package com.example.api.agregates.requests;

import java.util.List;

public record ChatRequest(String mensaje, List<ChatMensaje> historial) {
    // rol: "user" (cliente) o "model" (asistente)
    public record ChatMensaje(String rol, String texto) {}
}
