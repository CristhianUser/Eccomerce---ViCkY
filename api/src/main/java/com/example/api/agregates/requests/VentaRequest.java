package com.example.api.agregates.requests;

import lombok.Getter;
import lombok.Setter;

import java.util.Set;

@Getter
@Setter
public class VentaRequest {
    private Long metodoSeleccionado;
    private Long direccionId;
    private Set<ItemsRequest> items;
    // cardData del Card Payment Brick (token, payment_method_id, issuer_id, installments, payer); solo para pagar-tarjeta
    private java.util.Map<String, Object> tarjeta;
}
