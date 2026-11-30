package com.example.api.controller;

import com.example.api.service.RegistroVentaService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/mp")
@RequiredArgsConstructor
public class MercadoPagoController {

    private final RegistroVentaService registroVentaService;

    // Clave secreta del webhook (panel de MP > Webhooks). Vacía = no se valida la firma (solo local)
    @Value("${mercadopago.webhook-secret:}")
    private String webhookSecret;

    // Webhook de Mercado Pago: llega como {"type":"payment","data":{"id":"123"}} o como ?topic=payment&id=123.
    // No se confía en el contenido: el pago se vuelve a consultar a MP con el token.
    // Si hay clave secreta, se exige la firma x-signature de MP.
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestBody(required = false) Map<String, Object> body,
                                        @RequestParam(required = false) String type,
                                        @RequestParam(required = false) String topic,
                                        @RequestParam(name = "data.id", required = false) String dataId,
                                        @RequestParam(required = false) String id,
                                        @RequestHeader(name = "x-signature", required = false) String xSignature,
                                        @RequestHeader(name = "x-request-id", required = false) String xRequestId) {
        if (!webhookSecret.isBlank() && !firmaValida(webhookSecret, xSignature, xRequestId, dataId)) {
            return ResponseEntity.status(401).build();
        }
        String tipo = body != null && body.get("type") != null ? body.get("type").toString() : type != null ? type : topic;
        String paymentId = body != null && body.get("data") instanceof Map<?, ?> data && data.get("id") != null
                ? data.get("id").toString() : dataId != null ? dataId : id;
        if ("payment".equals(tipo) && paymentId != null) registroVentaService.notificacionMercadoPago(paymentId);
        return ResponseEntity.ok().build(); // 200 rápido o MP reintenta
    }

    // Formato de MP: x-signature = "ts=...,v1=<hmac>"; manifest "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" (se omite lo que no llega)
    static boolean firmaValida(String secret, String xSignature, String xRequestId, String dataId) {
        if (xSignature == null) return false;
        String ts = null, v1 = null;
        for (String parte : xSignature.split(",")) {
            String[] kv = parte.trim().split("=", 2);
            if (kv.length != 2) continue;
            if (kv[0].equals("ts")) ts = kv[1];
            else if (kv[0].equals("v1")) v1 = kv[1];
        }
        if (ts == null || v1 == null) return false;
        String manifest = (dataId != null ? "id:" + dataId.toLowerCase() + ";" : "")
                + (xRequestId != null ? "request-id:" + xRequestId + ";" : "")
                + "ts:" + ts + ";";
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] esperado = mac.doFinal(manifest.getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(esperado, HexFormat.of().parseHex(v1));
        } catch (Exception e) {
            return false; // v1 mal formado o error de cripto = firma inválida
        }
    }
}
