package com.example.api.service.impl;

import com.example.api.agregates.responses.ChatResponse.ProductoChat;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ChatServiceImplTest {

    @Test
    void palabrasQuitaTildesPluralesYPalabrasCortas() {
        assertEquals(List.of("hay", "polo", "negro", "talla"), ChatServiceImpl.palabras("¿Hay polos NEGROS en talla M?"));
        assertEquals(List.of("pantalon"), ChatServiceImpl.palabras("pantalón"));
        assertEquals(List.of(), ChatServiceImpl.palabras(null));
    }

    @Test
    void mencionadosSoloDevuelveLasPrendasQueNombraLaRespuesta() {
        var shortRojo = new ProductoChat(1L, "DIAMOND", "Short", "SHO-1", "S", "Rojo", 23.0, 19, null);
        var zapatilla = new ProductoChat(2L, "Air Force 1", "Zapatillas", "ZAP-1", "40", "Blanco", 499.99, 10, null);
        assertEquals(List.of(zapatilla), ChatServiceImpl.mencionados("Para la disco te van las air force 1 🔥", List.of(shortRojo, zapatilla)));
    }
}
