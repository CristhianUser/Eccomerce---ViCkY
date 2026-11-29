package com.example.api.service;

import com.example.api.entity.VentaProducto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Checkout Pro de Mercado Pago: crea la preferencia (link de pago) y consulta pagos. El token nunca sale del backend.
@Service
@Slf4j
public class MercadoPagoService {

    private final RestClient mp;
    private final String accessToken;
    private final String frontUrl;
    private final String apiPublicUrl;

    public MercadoPagoService(@Value("${mercadopago.access-token:${MERCADOPAGO_ACCESS_TOKEN:}}") String accessToken,
                              @Value("${app.front-url:http://localhost:5173}") String frontUrl,
                              @Value("${app.api-public-url:}") String apiPublicUrl) {
        this.accessToken = accessToken;
        this.frontUrl = frontUrl.replaceAll("/+$", "");
        this.apiPublicUrl = apiPublicUrl.replaceAll("/+$", "");
        // Cliente HTTP de Java: HttpURLConnection pierde el cuerpo de los 401 en POST y no se veía el motivo de MP
        var factory = new JdkClientHttpRequestFactory(java.net.http.HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.mp = RestClient.builder().baseUrl("https://api.mercadopago.com").requestFactory(factory).build();
    }

    public record Preferencia(String id, String initPoint) {}

    // Un solo ítem con el total (productos + envío): así el monto cobrado es exactamente ventaTotal
    public Preferencia crearPreferencia(VentaProducto venta) {
        String volver = frontUrl + "/pago/resultado";
        Map<String, Object> body = new HashMap<>();
        body.put("items", List.of(Map.of(
                "id", venta.getIdVenta(),
                "title", "Pedido Vicky #" + venta.getIdVenta(),
                "quantity", 1,
                "currency_id", "PEN",
                "unit_price", venta.getVentaTotal())));
        body.put("external_reference", venta.getIdVenta());
        body.put("back_urls", Map.of("success", volver, "failure", volver, "pending", volver));
        if (frontUrl.startsWith("https://")) body.put("auto_return", "approved"); // MP no acepta auto_return con localhost
        if (apiPublicUrl.startsWith("https://")) body.put("notification_url", apiPublicUrl + "/api/v1/mp/webhook");
        JsonNode r = llamar(() -> mp.post().uri("/checkout/preferences")
                .header("Authorization", "Bearer " + token())
                .body(body).retrieve().body(JsonNode.class));
        return new Preferencia(r.path("id").asString(), r.path("init_point").asString());
    }

    // Cobra con el token de tarjeta del Brick. El monto sale del pedido, nunca del front.
    // Solo se reenvían los campos conocidos del cardData; la idempotencia por idVenta evita cobrar dos veces el mismo pedido.
    // Usa la API Orders: /v1/payments responde 401 "Unauthorized use of live credentials" con las credenciales de prueba APP_USR.
    // Devuelve el pago con la forma de /v1/payments (id, status, status_detail, external_reference, transaction_amount) para aplicarPagoMp.
    public JsonNode cobrarTarjeta(VentaProducto venta, Map<String, Object> tarjeta) {
        String monto = String.format(java.util.Locale.ROOT, "%.2f", venta.getVentaTotal());
        Map<String, Object> metodo = new HashMap<>();
        metodo.put("id", tarjeta.get("payment_method_id"));
        metodo.put("type", tarjeta.getOrDefault("payment_type_id", "credit_card"));
        metodo.put("token", tarjeta.get("token"));
        metodo.put("installments", tarjeta.getOrDefault("installments", 1));
        // El pagador es el usuario logueado, no lo que mande el front (MP exige que coincida con la cuenta: en pruebas, un test buyer)
        Map<String, Object> payer = new HashMap<>();
        if (tarjeta.get("payer") instanceof Map<?, ?> m && m.get("identification") != null) payer.put("identification", m.get("identification"));
        if (venta.getUsuario() != null) payer.put("email", venta.getUsuario().getEmail());
        Map<String, Object> body = Map.of(
                "type", "online", "processing_mode", "automatic", "total_amount", monto,
                "external_reference", venta.getIdVenta(), "description", "Pedido Vicky #" + venta.getIdVenta(),
                "payer", payer,
                "transactions", Map.of("payments", List.of(Map.of("amount", monto, "payment_method", metodo))));
        log.info("Cobro con tarjeta del pedido {} a nombre de {}", venta.getIdVenta(), payer.get("email"));
        JsonNode orden = llamar(() -> {
            try {
                return mp.post().uri("/v1/orders")
                        .header("Authorization", "Bearer " + token())
                        .header("X-Idempotency-Key", venta.getIdVenta())
                        .body(body).retrieve().body(JsonNode.class);
            } catch (org.springframework.web.client.HttpClientErrorException e) {
                // 402 = tarjeta rechazada: la orden viene en "data" con el motivo
                JsonNode r = e.getStatusCode().value() == 402 ? e.getResponseBodyAs(JsonNode.class) : null;
                if (r != null && r.has("data")) return r.get("data");
                throw e;
            }
        });
        JsonNode pago = orden.path("transactions").path("payments").path(0);
        var res = tools.jackson.databind.node.JsonNodeFactory.instance.objectNode();
        res.put("id", pago.path("id").asString(""));
        res.put("status", switch (orden.path("status").asString("")) {
            case "processed" -> "approved";
            case "failed", "canceled", "expired" -> "rejected";
            default -> "in_process";
        });
        res.put("status_detail", pago.path("status_detail").asString(""));
        res.put("external_reference", orden.path("external_reference").asString(""));
        res.put("transaction_amount", orden.path("total_paid_amount").asDouble(0));
        return res;
    }

    // Respuesta de GET /v1/payments/{id}: status, external_reference, transaction_amount
    public JsonNode obtenerPago(String paymentId) {
        return llamar(() -> mp.get().uri("/v1/payments/{id}", paymentId)
                .header("Authorization", "Bearer " + token())
                .retrieve().body(JsonNode.class));
    }

    private String token() {
        if (accessToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Mercado Pago no está configurado");
        }
        return accessToken;
    }

    private static JsonNode llamar(java.util.function.Supplier<JsonNode> llamada) {
        try {
            JsonNode r = llamada.get();
            if (r == null) throw new RestClientException("respuesta vacía");
            return r;
        } catch (org.springframework.web.client.HttpClientErrorException e) { // 4xx: token vencido o datos mal ingresados
            log.warn("Mercado Pago rechazó la solicitud: {} {}", e.getStatusCode(), e.getResponseBodyAsString());
            // 401/403 = credenciales de la tienda (p. ej. "Unauthorized use of live credentials"), no culpa de la tarjeta
            if (e.getStatusCode().value() == 401 || e.getStatusCode().value() == 403) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Mercado Pago rechazó las credenciales de la tienda; avisa al administrador");
            }
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mercado Pago no aceptó los datos de la tarjeta, revísalos e intenta de nuevo");
        } catch (RestClientException e) {
            log.warn("Mercado Pago falló: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo conectar con Mercado Pago, intenta de nuevo");
        }
    }
}
