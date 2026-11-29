package com.example.api.agregates.requests;

// motivo es obligatorio cuando aprobado = false
public record RevisionPedidoRequest(Boolean aprobado, String motivo) {}
