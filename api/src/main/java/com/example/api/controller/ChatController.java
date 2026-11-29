package com.example.api.controller;

import com.example.api.agregates.requests.ChatRequest;
import com.example.api.agregates.requests.ChatRequest.ChatMensaje;
import com.example.api.agregates.responses.ChatResponse;
import com.example.api.service.ChatService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
public class ChatController {

    private static final int MAX_MENSAJE = 500;
    private static final int MAX_HISTORIAL = 6;
    private static final int LIMITE_POR_MINUTO = 10;

    private final ChatService chatService;
    // shortcut: límite en memoria de esta instancia; si se levantan varias réplicas, moverlo a Redis
    private final Map<String, long[]> ventanas = new ConcurrentHashMap<>();

    @PostMapping
    public ChatResponse chat(@RequestBody ChatRequest req, HttpServletRequest http) {
        String mensaje = req.mensaje() == null ? "" : req.mensaje().trim();
        if (mensaje.isEmpty() || mensaje.length() > MAX_MENSAJE)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El mensaje debe tener entre 1 y " + MAX_MENSAJE + " caracteres");
        // getRemoteAddr y no X-Forwarded-For: esa cabecera la puede falsear el cliente
        if (!permitido(http.getRemoteAddr()))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Enviaste muchos mensajes seguidos. Espera un minuto e intenta de nuevo.");

        List<ChatMensaje> historial = req.historial() == null ? List.of() : req.historial().stream()
                .filter(m -> m != null && m.texto() != null && !m.texto().isBlank())
                .map(m -> new ChatMensaje(m.rol(), m.texto().length() > MAX_MENSAJE * 2 ? m.texto().substring(0, MAX_MENSAJE * 2) : m.texto()))
                .toList();
        if (historial.size() > MAX_HISTORIAL) historial = historial.subList(historial.size() - MAX_HISTORIAL, historial.size());

        return chatService.responder(mensaje, historial);
    }

    private boolean permitido(String ip) {
        long minuto = System.currentTimeMillis() / 60_000;
        if (ventanas.size() > 10_000) ventanas.clear(); // evita que el mapa crezca sin fin
        long[] v = ventanas.compute(ip, (k, previo) -> previo == null || previo[0] != minuto
                ? new long[]{minuto, 1}
                : new long[]{minuto, previo[1] + 1});
        return v[1] <= LIMITE_POR_MINUTO;
    }
}
