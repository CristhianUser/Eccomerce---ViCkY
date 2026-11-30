package com.example.api.controller;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MercadoPagoFirmaTest {

    // HMAC-SHA256("secreto", "id:abc123;request-id:req-1;ts:1700000000;") calculado con openssl
    private static final String V1 = "391636fe61a5c4ca4c95458bc592619cdf47bf83edb4c1e17da7179dc42f17cd";

    @Test
    void aceptaFirmaCorrecta() {
        assertTrue(MercadoPagoController.firmaValida("secreto", "ts=1700000000,v1=" + V1, "req-1", "ABC123"));
    }

    @Test
    void rechazaFirmaAlterada() {
        assertFalse(MercadoPagoController.firmaValida("otro", "ts=1700000000,v1=" + V1, "req-1", "abc123"));
        assertFalse(MercadoPagoController.firmaValida("secreto", "ts=1700000001,v1=" + V1, "req-1", "abc123"));
        assertFalse(MercadoPagoController.firmaValida("secreto", null, "req-1", "abc123"));
        assertFalse(MercadoPagoController.firmaValida("secreto", "ts=1,v1=zz", "req-1", "abc123"));
    }
}
