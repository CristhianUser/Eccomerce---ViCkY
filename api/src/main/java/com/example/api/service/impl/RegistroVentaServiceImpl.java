package com.example.api.service.impl;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.example.api.agregates.requests.ItemsRequest;
import com.example.api.agregates.requests.VentaRequest;
import com.example.api.entity.*;
import com.example.api.repository.*;
import com.example.api.service.RegistroVentaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class RegistroVentaServiceImpl implements RegistroVentaService {

    private final VentaProductoRepository ventaProductoRepository;
    private final DetalleVentaRepository detalleVentaRepository;
    private final VarianteProductoRepository varianteProductoRepository;
    private final UserRepository userRepository;
    private final MetodoPagoRepository metodoPagoRepository;
    private final PagoRepository pagoRepository;

    @Transactional
    @Override
    public VentaProducto generarVenta(VentaRequest venta) {
        if (venta == null || venta.getItems() == null || venta.getItems().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El pedido no tiene productos");
        }
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        Usuario usuarioLog = userRepository.findByEmail(email);

        MetodoPago metodoPagoRelacionado = venta.getMetodoSeleccionado() == null ? null
                : metodoPagoRepository.findByIdAndPagoUsuario(venta.getMetodoSeleccionado(), usuarioLog);
        if (metodoPagoRelacionado == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un método de pago tuyo");
        }

        VentaProducto ventaProducto = new VentaProducto();
        ventaProducto.setUsuario(usuarioLog);
        double totalGeneral = 0;
        for (ItemsRequest item : venta.getItems()) {
            Integer cantidad = item.getCantidadVariante();
            if (cantidad == null || cantidad <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cantidad inválida para " + item.getCodigoVariante());
            }
            VarianteProducto producto = varianteProductoRepository.findForUpdate(item.getCodigoVariante());
            if (producto == null || Boolean.FALSE.equals(producto.getEstado())) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no disponible: " + item.getCodigoVariante());
            }
            int stock = producto.getStock() == null ? 0 : producto.getStock();
            if (stock < cantidad) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Stock insuficiente para " + item.getCodigoVariante() + " (disponible: " + stock + ")");
            }
            producto.setStock(stock - cantidad);
            if (producto.getStock() == 0) producto.setEstado(false);

            DetalleVenta detalleVenta = new DetalleVenta();
            detalleVenta.setVarianteProducto(producto);
            detalleVenta.setPrecioUnitario(producto.getPrecio());
            detalleVenta.setProductoCantidad(cantidad);
            // shortcut: dinero en Double; pasar a BigDecimal si se manejan descuentos o impuestos
            double subTotal = Math.round(producto.getPrecio() * cantidad * 100) / 100.0;
            detalleVenta.setPrecioTotal(subTotal);
            ventaProducto.vincularDetalle(detalleVenta);
            totalGeneral += subTotal;
        }
        totalGeneral = Math.round(totalGeneral * 100) / 100.0;
        ventaProducto.setVentaTotal(totalGeneral);
        Pago nuevoPago = new Pago();
        nuevoPago.setMetodo(metodoPagoRelacionado);
        nuevoPago.setMonto(totalGeneral);
        pagoRepository.save(nuevoPago);
        ventaProducto.setPago(nuevoPago);
        log.info("Venta generada por : {}, detalles :{}", email, venta.getItems().size());
        return ventaProductoRepository.save(ventaProducto);
    }

    @Override
    public java.util.List<VentaProducto> misPedidos() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return ventaProductoRepository.findByUsuarioEmailOrderByFechaCreacionDesc(email);
    }
}
