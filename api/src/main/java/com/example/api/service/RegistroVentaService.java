package com.example.api.service;

import com.example.api.agregates.requests.VentaRequest;
import com.example.api.entity.VentaProducto;

public interface RegistroVentaService {
    VentaProducto generarVenta(VentaRequest venta);
    VentaProducto pagarConMercadoPago(VentaRequest venta);
    VentaProducto pagarConTarjeta(VentaRequest venta);
    VentaProducto confirmarMercadoPago(String idVenta, String paymentId);
    void notificacionMercadoPago(String paymentId);
    java.util.List<VentaProducto> misPedidos();
    java.util.List<com.example.api.agregates.responses.PedidoAdminResponse> todosLosPedidos();
    VentaProducto cancelarPorCliente(String idVenta);
    VentaProducto editarCantidades(String idVenta, java.util.Collection<com.example.api.agregates.requests.ItemsRequest> items);
    VentaProducto revisar(String idVenta, com.example.api.agregates.requests.RevisionPedidoRequest revision);
}
