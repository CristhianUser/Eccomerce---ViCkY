package com.example.api.service.impl;

import com.example.api.agregates.requests.ItemsRequest;
import com.example.api.agregates.requests.VentaRequest;
import com.example.api.entity.Direccion;
import com.example.api.entity.MetodoPago;
import com.example.api.entity.Sede;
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
    DireccionRepository direccionRepo = mock(DireccionRepository.class);
    SedeRepository sedeRepo = mock(SedeRepository.class);
    com.example.api.service.MercadoPagoService mp = mock(com.example.api.service.MercadoPagoService.class);
    RegistroVentaServiceImpl service = new RegistroVentaServiceImpl(ventaRepo, mock(DetalleVentaRepository.class),
            varianteRepo, userRepo, metodoRepo, mock(PagoRepository.class), direccionRepo, sedeRepo, mp);

    VarianteProducto variante = new VarianteProducto();

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("a@b.com", null));
        Usuario u = new Usuario();
        u.setEmail("a@b.com");
        when(userRepo.findByEmail("a@b.com")).thenReturn(u);
        when(metodoRepo.findByIdAndPagoUsuario(1L, u)).thenReturn(new MetodoPago());
        Direccion casa = new Direccion();
        casa.setDireccion("Av. Grau 100"); casa.setDistrito("Barranco"); casa.setLatitud(-12.1490); casa.setLongitud(-77.0215);
        when(direccionRepo.findByIdAndUsuario(7L, u)).thenReturn(casa);
        Sede sede = new Sede();
        sede.setNombre("Miraflores"); sede.setLatitud(-12.1211); sede.setLongitud(-77.0297);
        when(sedeRepo.findByActivaTrue()).thenReturn(java.util.List.of(sede));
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
        v.setDireccionId(7L);
        v.setItems(Set.of(item));
        return v;
    }

    @Test
    void descuentaStockYCalculaTotal() {
        VentaProducto venta = service.generarVenta(pedido(3));
        assertTrue(venta.getCostoEnvio() > 0);
        assertEquals(Math.round((89.70 + venta.getCostoEnvio()) * 100) / 100.0, venta.getVentaTotal());
        assertEquals("Miraflores", venta.getSede().getNombre());
        assertEquals("Av. Grau 100, Barranco", venta.getDireccionEntrega());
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
    void exigeDireccionDeEntrega() {
        VentaRequest v = pedido(1);
        v.setDireccionId(null);
        assertThrows(ResponseStatusException.class, () -> service.generarVenta(v));
        assertEquals(3, variante.getStock());
    }

    @Test
    void rechazaCantidadCero() {
        assertThrows(ResponseStatusException.class, () -> service.generarVenta(pedido(0)));
    }

    VentaProducto pedidoMp() {
        when(mp.crearPreferencia(any())).thenReturn(new com.example.api.service.MercadoPagoService.Preferencia("pref-1", "https://mp/pagar"));
        VentaRequest r = pedido(1);
        r.setMetodoSeleccionado(null);
        VentaProducto v = service.pagarConMercadoPago(r);
        when(ventaRepo.findById(v.getIdVenta())).thenReturn(java.util.Optional.of(v));
        return v;
    }

    tools.jackson.databind.JsonNode pagoMp(String ref, String status, double monto) {
        return tools.jackson.databind.json.JsonMapper.builder().build().readTree(
                "{\"id\":99,\"status\":\"" + status + "\",\"external_reference\":\"" + ref + "\",\"transaction_amount\":" + monto + "}");
    }

    @Test
    void mercadoPagoApruebaSoloConMontoExacto() {
        VentaProducto v = pedidoMp();
        assertEquals("https://mp/pagar", v.getMpInitPoint());
        assertNull(v.getPago().getMetodo());
        assertNull(v.getAprobado());

        when(mp.obtenerPago("98")).thenReturn(pagoMp(v.getIdVenta(), "approved", v.getVentaTotal() - 1));
        service.confirmarMercadoPago(v.getIdVenta(), "98");
        assertNull(v.getAprobado());
        assertEquals("monto_distinto", v.getMpEstado());

        when(mp.obtenerPago("99")).thenReturn(pagoMp(v.getIdVenta(), "approved", v.getVentaTotal()));
        service.confirmarMercadoPago(v.getIdVenta(), "99");
        assertTrue(v.getAprobado());
        assertEquals("Mercado Pago", v.getRevisadoPor());
    }

    @Test
    void mercadoPagoRechazaPagoDeOtroPedidoYPedidoAjeno() {
        VentaProducto v = pedidoMp();
        when(mp.obtenerPago("99")).thenReturn(pagoMp("otro", "approved", v.getVentaTotal()));
        assertThrows(ResponseStatusException.class, () -> service.confirmarMercadoPago(v.getIdVenta(), "99"));

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("x@y.com", null));
        assertThrows(ResponseStatusException.class, () -> service.confirmarMercadoPago(v.getIdVenta(), "99"));
        assertNull(v.getAprobado());
    }

    @Test
    void tarjetaApruebaORechazaConMensaje() {
        VentaRequest r = pedido(1);
        r.setMetodoSeleccionado(null);
        assertThrows(ResponseStatusException.class, () -> service.pagarConTarjeta(r)); // sin token
        r.setTarjeta(java.util.Map.of("token", "tok"));
        when(mp.cobrarTarjeta(any(), any())).thenAnswer(a -> pagoMp(((VentaProducto) a.getArgument(0)).getIdVenta(), "approved",
                ((VentaProducto) a.getArgument(0)).getVentaTotal()));
        assertTrue(service.pagarConTarjeta(r).getAprobado());

        org.mockito.Mockito.doReturn(tools.jackson.databind.json.JsonMapper.builder().build()
                .readTree("{\"status\":\"rejected\",\"status_detail\":\"cc_rejected_insufficient_amount\"}"))
                .when(mp).cobrarTarjeta(any(), any());
        var e = assertThrows(ResponseStatusException.class, () -> service.pagarConTarjeta(r));
        assertEquals(402, e.getStatusCode().value());
        assertEquals("Tu tarjeta no tiene fondos suficientes", e.getReason());
    }

    ItemsRequest cantidad(int n) {
        ItemsRequest i = new ItemsRequest();
        i.setCodigoVariante("POL-M-001-ROJ-M");
        i.setCantidadVariante(n);
        return i;
    }

    @Test
    void clienteCancelaPedidoPendienteYVuelveElStock() {
        VentaProducto v = pedidoMp();
        assertEquals(2, variante.getStock());
        service.cancelarPorCliente(v.getIdVenta());
        assertEquals(3, variante.getStock());
        assertTrue(v.getCancelado());
        assertFalse(v.getAprobado());
        var e = assertThrows(ResponseStatusException.class, () -> service.cancelarPorCliente(v.getIdVenta()));
        assertEquals(409, e.getStatusCode().value()); // ya no se puede tocar
    }

    @Test
    void clienteEditaCantidadesYSeRecalculaTotal() {
        VentaProducto v = pedidoMp();
        double envio = v.getCostoEnvio();
        service.editarCantidades(v.getIdVenta(), java.util.List.of(cantidad(2)));
        assertEquals(1, variante.getStock());
        assertEquals(Math.round((59.80 + v.getCostoEnvio()) * 100) / 100.0, v.getVentaTotal(), 0.001);
        assertEquals(v.getVentaTotal(), v.getPago().getMonto(), 0.001);
        verify(mp, times(2)).crearPreferencia(any()); // nuevo link de pago con el total nuevo
        assertTrue(envio >= 0);

        assertThrows(ResponseStatusException.class, () -> service.editarCantidades(v.getIdVenta(), java.util.List.of(cantidad(0))));
        assertThrows(ResponseStatusException.class, () -> service.editarCantidades(v.getIdVenta(), java.util.List.of(cantidad(4))));
    }

    @Test
    void pedidoAprobadoOConPagoEnCursoNoSeEdita() {
        VentaProducto v = pedidoMp();
        v.setMpPaymentId("99");
        v.setMpEstado("in_process");
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.cancelarPorCliente(v.getIdVenta())).getStatusCode().value());
        v.setMpEstado("approved");
        v.setAprobado(true);
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.editarCantidades(v.getIdVenta(), java.util.List.of(cantidad(2)))).getStatusCode().value());
    }
}
