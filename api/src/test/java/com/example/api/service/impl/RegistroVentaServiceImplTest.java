package com.example.api.service.impl;

import com.example.api.agregates.requests.ItemsRequest;
import com.example.api.agregates.requests.VentaRequest;
import com.example.api.entity.MetodoPago;
import com.example.api.entity.Usuario;
import com.example.api.entity.VarianteProducto;
import com.example.api.entity.VentaProducto;
import com.example.api.repository.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RegistroVentaServiceImplTest {

    VentaProductoRepository ventaRepo = mock(VentaProductoRepository.class);
    VarianteProductoRepository varianteRepo = mock(VarianteProductoRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    MetodoPagoRepository metodoRepo = mock(MetodoPagoRepository.class);
    RegistroVentaServiceImpl service = new RegistroVentaServiceImpl(ventaRepo, mock(DetalleVentaRepository.class),
            varianteRepo, userRepo, metodoRepo, mock(PagoRepository.class));

    VarianteProducto variante = new VarianteProducto();

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("a@b.com", null));
        Usuario u = new Usuario();
        when(userRepo.findByEmail("a@b.com")).thenReturn(u);
        when(metodoRepo.findByIdAndPagoUsuario(1L, u)).thenReturn(new MetodoPago());
        variante.setCodigoVariante("POL-M-001-ROJ-M");
        variante.setPrecio(29.90);
        variante.setStock(3);
        variante.setEstado(true);
        when(varianteRepo.findForUpdate("POL-M-001-ROJ-M")).thenReturn(variante);
        when(ventaRepo.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    @AfterEach
    void tearDown() { SecurityContextHolder.clearContext(); }

    VentaRequest pedido(int cantidad) {
        ItemsRequest item = new ItemsRequest();
        item.setCodigoVariante("POL-M-001-ROJ-M");
        item.setCantidadVariante(cantidad);
        VentaRequest v = new VentaRequest();
        v.setMetodoSeleccionado(1L);
        v.setItems(Set.of(item));
        return v;
    }

    @Test
    void descuentaStockYCalculaTotal() {
        VentaProducto venta = service.generarVenta(pedido(3));
        assertEquals(89.70, venta.getVentaTotal());
        assertEquals(0, variante.getStock());
        assertFalse(variante.getEstado());
    }

    @Test
    void rechazaSiNoHayStock() {
        var e = assertThrows(ResponseStatusException.class, () -> service.generarVenta(pedido(4)));
        assertEquals(409, e.getStatusCode().value());
        assertEquals(3, variante.getStock());
    }

    @Test
    void rechazaCantidadCero() {
        assertThrows(ResponseStatusException.class, () -> service.generarVenta(pedido(0)));
    }
}
