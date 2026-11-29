package com.example.api.service;

import com.example.api.agregates.requests.ChatRequest.ChatMensaje;
import com.example.api.agregates.responses.ChatResponse;

import java.util.List;

public interface ChatService {
    ChatResponse responder(String mensaje, List<ChatMensaje> historial);
}
