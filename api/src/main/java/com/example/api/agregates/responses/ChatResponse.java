package com.example.api.agregates.responses;

import java.util.List;

// conIa = false cuando respondió el buscador de respaldo (Gemini caído, sin cuota o sin key)
public record ChatResponse(String respuesta, List<ProductoChat> productos, boolean conIa) {
    public record ProductoChat(Long idProducto, String nombre, String categoria, String codigoVariante, String talla,
                               String color, Double precio, Integer stock, String foto) {}
}
