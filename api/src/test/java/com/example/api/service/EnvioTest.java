package com.example.api.service;

import com.example.api.entity.Sede;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class EnvioTest {

    private static Sede sede(String nombre, double lat, double lng) {
        Sede s = new Sede();
        s.setNombre(nombre); s.setLatitud(lat); s.setLongitud(lng);
        return s;
    }

    @Test
    void eligeLaSedeMasCercanaYCalculaCostoYTiempo() {
        Sede miraflores = sede("Miraflores", -12.1211, -77.0297);
        Sede losOlivos = sede("Los Olivos", -11.9917, -77.0707);
        // Barranco, ~3 km de Miraflores
        Envio.Cotizacion c = Envio.cotizar(List.of(losOlivos, miraflores), -12.1490, -77.0215, 50);
        assertEquals("Miraflores", c.sede().getNombre());
        assertTrue(c.distanciaKm() > 3 && c.distanciaKm() < 5, "km=" + c.distanciaKm());
        assertEquals(Math.round((5 + c.distanciaKm()) * 100) / 100.0, c.costoEnvio());
        assertEquals(c.minutosMin() + 20, c.minutosMax());
        assertEquals(0, c.minutosMin() % 5);
    }

    @Test
    void envioGratisDesde199() {
        Envio.Cotizacion c = Envio.cotizar(List.of(sede("A", -12.1211, -77.0297)), -12.1490, -77.0215, 199);
        assertEquals(0, c.costoEnvio());
    }

    @Test
    void fueraDeCoberturaOSinSedesFalla() {
        // Lima → Chancay, ~70 km
        assertThrows(ResponseStatusException.class, () -> Envio.cotizar(List.of(sede("A", -12.1211, -77.0297)), -11.5650, -77.2700, 50));
        assertThrows(ResponseStatusException.class, () -> Envio.cotizar(List.of(), -12.1, -77.0, 50));
    }
}
