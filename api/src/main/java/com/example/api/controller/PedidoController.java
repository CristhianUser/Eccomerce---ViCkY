package com.example.api.controller;

import com.example.api.agregates.requests.VentaRequest;
import com.example.api.entity.VentaProducto;
import com.example.api.service.RegistroVentaService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class PedidoController {

    private final RegistroVentaService registroVentaService;

    @PostMapping("/crear-pedido")
    private VentaProducto crearPedido(@RequestBody VentaRequest ventaRequest){
        return registroVentaService.generarVenta(ventaRequest);
    }

    // Body igual a crear-pedido sin metodoSeleccionado; responde el pedido con mpInitPoint (link a Mercado Pago)
    @PostMapping("/pagar-mp")
    public VentaProducto pagarConMercadoPago(@RequestBody VentaRequest ventaRequest) {
        return registroVentaService.pagarConMercadoPago(ventaRequest);
    }

    // Body: {direccionId, items, tarjeta: cardData del Brick} → pedido aprobado o en revisión; 402 si la tarjeta se rechaza
    @PostMapping("/pagar-tarjeta")
    public VentaProducto pagarConTarjeta(@RequestBody VentaRequest ventaRequest) {
        return registroVentaService.pagarConTarjeta(ventaRequest);
    }

    @PostMapping("/{idVenta}/mp-confirmar")
    public VentaProducto confirmarMercadoPago(@org.springframework.web.bind.annotation.PathVariable String idVenta,
                                              @org.springframework.web.bind.annotation.RequestParam(required = false) String paymentId) {
        return registroVentaService.confirmarMercadoPago(idVenta, paymentId);
    }

    @org.springframework.web.bind.annotation.GetMapping("/mis-pedidos")
    private java.util.List<VentaProducto> misPedidos(){
        return registroVentaService.misPedidos();
    }

    @org.springframework.web.bind.annotation.GetMapping("/todos")
    public java.util.List<com.example.api.agregates.responses.PedidoAdminResponse> todos() {
        return registroVentaService.todosLosPedidos();
    }

    // El cliente cancela su pedido pendiente sin pagar: devuelve stock y queda como cancelado
    @org.springframework.web.bind.annotation.PatchMapping("/{idVenta}/cancelar")
    public VentaProducto cancelar(@org.springframework.web.bind.annotation.PathVariable String idVenta) {
        return registroVentaService.cancelarPorCliente(idVenta);
    }

    // Body: {"items":[{"codigoVariante":"...","cantidadVariante":2}]}; 0 = quitar ese producto
    @org.springframework.web.bind.annotation.PutMapping("/{idVenta}/items")
    public VentaProducto editarCantidades(@org.springframework.web.bind.annotation.PathVariable String idVenta,
                                         @RequestBody VentaRequest ventaRequest) {
        return registroVentaService.editarCantidades(idVenta, ventaRequest == null ? null : ventaRequest.getItems());
    }

    // Body: {"aprobado": false, "motivo": "El pago no llegó a la cuenta"}
    @org.springframework.web.bind.annotation.PatchMapping("/{idVenta}/revision")
    public VentaProducto revisar(@org.springframework.web.bind.annotation.PathVariable String idVenta,
                                 @RequestBody com.example.api.agregates.requests.RevisionPedidoRequest revision) {
        return registroVentaService.revisar(idVenta, revision);
    }

}
