package com.example.api.agregates.responses;

import com.example.api.entity.VentaProducto;

// El pedido oculta su usuario en el JSON; para el panel se agregan nombre y correo del cliente
public record PedidoAdminResponse(VentaProducto pedido, String cliente, String email) {}
