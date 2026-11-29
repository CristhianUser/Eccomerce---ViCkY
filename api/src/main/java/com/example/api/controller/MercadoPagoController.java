package com.example.api.controller;

import com.example.api.service.RegistroVentaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/mp")
@RequiredArgsConstructor
public class MercadoPagoController {

    private final RegistroVentaService registroVentaService;

    // Webhook de Mercado Pago: llega como {"type":"payment","data":{"id":"123"}} o como ?topic=payment&id=123.
    // No se confía en el contenido: el pago se vuelve a consultar a MP con el token.
    // shortcut: no valida la firma x-signature; agregarla con la clave secreta del webhook antes de producción
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestBody(required = false) Map<String, Object> body,
                                        @RequestParam(required = false) String type,
                                        @RequestParam(required = false) String topic,
                                        @RequestParam(name = "data.id", required = false) String dataId,
                                        @RequestParam(required = false) String id) {
        String tipo = body != null && body.get("type") != null ? body.get("type").toString() : type != null ? type : topic;
        String paymentId = body != null && body.get("data") instanceof Map<?, ?> data && data.get("id") != null
                ? data.get("id").toString() : dataId != null ? dataId : id;
        if ("payment".equals(tipo) && paymentId != null) registroVentaService.notificacionMercadoPago(paymentId);
        return ResponseEntity.ok().build(); // 200 rápido o MP reintenta
    }
}
