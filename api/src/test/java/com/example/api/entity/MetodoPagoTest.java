package com.example.api.entity;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MetodoPagoTest {

    @Test
    void tarjetaSoloGuardaLosUltimos4Digitos() {
        assertEquals("•••• 1234", MetodoPago.protegerDatos("BCP", "4557 8800 1122 1234"));
        assertThrows(IllegalArgumentException.class, () -> MetodoPago.protegerDatos("BBVA", "123"));
    }

    @Test
    void yapeGuardaElCelularValidado() {
        assertEquals("999 888 777", MetodoPago.protegerDatos("YAPE", "999888777"));
        assertThrows(IllegalArgumentException.class, () -> MetodoPago.protegerDatos("PLIN", "12345"));
    }
}
