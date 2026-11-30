package com.example.api.service.impl;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.example.api.agregates.requests.ItemsRequest;
import com.example.api.agregates.requests.RevisionPedidoRequest;
import com.example.api.agregates.requests.VentaRequest;
import com.example.api.agregates.responses.PedidoAdminResponse;
import com.example.api.entity.*;
import com.example.api.repository.*;
import com.example.api.service.Envio;
import com.example.api.service.MercadoPagoService;
import tools.jackson.databind.JsonNode;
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
    private final DireccionRepository direccionRepository;
    private final SedeRepository sedeRepository;
    private final MercadoPagoService mercadoPagoService;

    @Transactional
    @Override
    public VentaProducto generarVenta(VentaRequest venta) {
        Usuario usuarioLog = userRepository.findByEmail(emailActual());
        MetodoPago metodoPagoRelacionado = venta == null || venta.getMetodoSeleccionado() == null ? null
                : metodoPagoRepository.findByIdAndPagoUsuario(venta.getMetodoSeleccionado(), usuarioLog);
        if (metodoPagoRelacionado == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un método de pago tuyo");
        }
        return armarVenta(venta, usuarioLog, metodoPagoRelacionado);
    }

    // Pedido pagado con Checkout Pro: queda pendiente (stock reservado) hasta que Mercado Pago confirme el pago.
    // Si Mercado Pago falla, la excepción deshace la transacción y el stock vuelve.
    @Transactional
    @Override
    public VentaProducto pagarConMercadoPago(VentaRequest venta) {
        VentaProducto v = armarVenta(venta, userRepository.findByEmail(emailActual()), null);
        MercadoPagoService.Preferencia pref = mercadoPagoService.crearPreferencia(v);
        v.setMpPreferenceId(pref.id());
        v.setMpInitPoint(pref.initPoint());
        return v;
    }

    // Pago con tarjeta dentro de la tienda (Card Payment Brick). Rechazado = se lanza 402 y la transacción
    // deshace el pedido y el stock; aprobado o en revisión = el pedido queda guardado.
    // shortcut: si MP aprueba y luego falla el commit de la BD, el cobro queda sin pedido; conciliar con el webhook si pasa
    @Transactional
    @Override
    public VentaProducto pagarConTarjeta(VentaRequest venta) {
        if (venta == null || venta.getTarjeta() == null || venta.getTarjeta().get("token") == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Faltan los datos de la tarjeta");
        }
        VentaProducto v = armarVenta(venta, userRepository.findByEmail(emailActual()), null);
        JsonNode pago = mercadoPagoService.cobrarTarjeta(v, venta.getTarjeta());
        if ("rejected".equals(pago.path("status").asString(""))) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED, motivoRechazo(pago.path("status_detail").asString("")));
        }
        return aplicarPagoMp(v, pago);
    }

    static String motivoRechazo(String detalle) {
        return switch (detalle.replaceFirst("^cc_rejected_", "")) { // Orders manda el motivo sin el prefijo cc_rejected_
            case "insufficient_amount" -> "Tu tarjeta no tiene fondos suficientes";
            case "bad_filled_security_code" -> "El código de seguridad es incorrecto";
            case "bad_filled_date" -> "La fecha de vencimiento es incorrecta";
            case "bad_filled_card_number", "bad_filled_other" -> "Revisa los datos de la tarjeta";
            case "call_for_authorize" -> "Debes autorizar el pago con tu banco";
            case "card_disabled" -> "Tu tarjeta está desactivada; llama a tu banco para activarla";
            case "duplicated_payment" -> "Ya hiciste un pago por este monto; usa otra tarjeta si necesitas pagar de nuevo";
            case "high_risk" -> "El pago fue rechazado por seguridad; prueba con otra tarjeta";
            default -> "El pago fue rechazado; prueba con otra tarjeta";
        };
    }

    // El cliente vuelve de Mercado Pago con ?payment_id=: se consulta el pago a MP, nunca se cree lo que dice la URL
    @Transactional
    @Override
    public VentaProducto confirmarMercadoPago(String idVenta, String paymentId) {
        String email = emailActual();
        VentaProducto venta = ventaProductoRepository.findById(idVenta)
                .filter(v -> v.getUsuario() != null && email.equals(v.getUsuario().getEmail()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado"));
        // volvió sin pagar, o ya resuelto (el cobro con tarjeta usa Orders: su id PAY… no existe en /v1/payments)
        if (paymentId == null || paymentId.isBlank() || venta.getAprobado() != null) return venta;
        return aplicarPagoMp(venta, mercadoPagoService.obtenerPago(paymentId));
    }

    @Transactional
    @Override
    public void notificacionMercadoPago(String paymentId) {
        JsonNode pago = mercadoPagoService.obtenerPago(paymentId);
        ventaProductoRepository.findById(pago.path("external_reference").asString(""))
                .ifPresent(v -> aplicarPagoMp(v, pago));
    }

    // Solo se aprueba con status approved, del pedido correcto y por el monto exacto
    VentaProducto aplicarPagoMp(VentaProducto venta, JsonNode pago) {
        if (!venta.getIdVenta().equals(pago.path("external_reference").asString(""))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ese pago no corresponde a este pedido");
        }
        if (venta.getAprobado() != null) return venta; // ya resuelto: el webhook y el retorno pueden llegar los dos
        String estado = pago.path("status").asString("");
        venta.setMpPaymentId(pago.path("id").asString(""));
        venta.setMpEstado(estado);
        if ("approved".equals(estado)) {
            if (Math.abs(pago.path("transaction_amount").asDouble(-1) - venta.getVentaTotal()) > 0.009) {
                log.warn("Pago MP {} con monto distinto al pedido {}", venta.getMpPaymentId(), venta.getIdVenta());
                venta.setMpEstado("monto_distinto"); // queda pendiente para que el admin lo revise
                return venta;
            }
            venta.setAprobado(true);
            venta.setFechaRevision(new java.util.Date());
            venta.setRevisadoPor("Mercado Pago");
            log.info("Pedido {} aprobado por Mercado Pago (pago {})", venta.getIdVenta(), venta.getMpPaymentId());
        }
        // shortcut: rejected/pending dejan el pedido pendiente con stock reservado (el cliente reintenta con mpInitPoint
        // o el admin lo rechaza y devuelve stock); agregar un job que cancele los no pagados en 24 h si se acumulan
        return venta;
    }

    private static String emailActual() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    private VentaProducto armarVenta(VentaRequest venta, Usuario usuarioLog, MetodoPago metodoPagoRelacionado) {
        if (venta == null || venta.getItems() == null || venta.getItems().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El pedido no tiene productos");
        }
        Direccion direccion = venta.getDireccionId() == null ? null
                : direccionRepository.findByIdAndUsuario(venta.getDireccionId(), usuarioLog);
        if (direccion == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Elige una dirección de entrega tuya");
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
        Envio.Cotizacion envio = Envio.cotizar(sedeRepository.findByActivaTrue(), direccion.getLatitud(), direccion.getLongitud(), totalGeneral);
        ventaProducto.setDireccionEntrega(direccion.getDireccion() + (direccion.getDistrito() == null || direccion.getDistrito().isBlank() ? "" : ", " + direccion.getDistrito()));
        ventaProducto.setReferenciaEntrega(direccion.getReferencia());
        ventaProducto.setLatitudEntrega(direccion.getLatitud());
        ventaProducto.setLongitudEntrega(direccion.getLongitud());
        ventaProducto.setSede(envio.sede());
        ventaProducto.setDistanciaKm(envio.distanciaKm());
        ventaProducto.setCostoEnvio(envio.costoEnvio());
        ventaProducto.setMinutosMin(envio.minutosMin());
        ventaProducto.setMinutosMax(envio.minutosMax());
        totalGeneral = Math.round((totalGeneral + envio.costoEnvio()) * 100) / 100.0;
        ventaProducto.setVentaTotal(totalGeneral);
        Pago nuevoPago = new Pago();
        nuevoPago.setMetodo(metodoPagoRelacionado); // null = Mercado Pago
        nuevoPago.setMonto(totalGeneral);
        pagoRepository.save(nuevoPago);
        ventaProducto.setPago(nuevoPago);
        log.info("Venta generada por : {}, detalles :{}", usuarioLog.getEmail(), venta.getItems().size());
        return ventaProductoRepository.save(ventaProducto);
    }

    @Override
    public java.util.List<VentaProducto> misPedidos() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return ventaProductoRepository.findByUsuarioEmailOrderByFechaCreacionDesc(email);
    }

    @Transactional(readOnly = true)
    @Override
    public List<PedidoAdminResponse> todosLosPedidos() {
        return ventaProductoRepository.findAllByOrderByFechaCreacionDesc().stream()
                .map(v -> new PedidoAdminResponse(v,
                        v.getUsuario() == null ? null : v.getUsuario().getNombreCompleto(),
                        v.getUsuario() == null ? null : v.getUsuario().getEmail()))
                .toList();
    }

    // Pedido propio que el cliente aún puede tocar: pendiente y sin pago en curso o aprobado en Mercado Pago
    private VentaProducto pedidoEditableDelCliente(String idVenta) {
        String email = emailActual();
        VentaProducto venta = ventaProductoRepository.findById(idVenta)
                .filter(v -> v.getUsuario() != null && email.equals(v.getUsuario().getEmail()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado"));
        if (venta.getAprobado() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este pedido ya fue revisado y no se puede cambiar");
        }
        boolean pagoEnCurso = venta.getMpPaymentId() != null && !venta.getMpPaymentId().isBlank()
                && !"rejected".equals(venta.getMpEstado());
        if (pagoEnCurso) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este pedido ya tiene un pago en Mercado Pago y no se puede cambiar");
        }
        return venta;
    }

    // Suma (o resta, si delta < 0) stock a la variante del detalle y la reactiva si vuelve a tener stock
    private void moverStock(DetalleVenta d, int delta) {
        VarianteProducto v = varianteProductoRepository.findForUpdate(d.getVarianteProducto().getCodigoVariante());
        if (v == null) return;
        int actual = v.getStock() == null ? 0 : v.getStock();
        if (actual + delta < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Stock insuficiente para " + v.getCodigoVariante() + " (disponible: " + actual + ")");
        }
        v.setStock(actual + delta);
        v.setEstado(actual + delta > 0);
    }

    @Transactional
    @Override
    public VentaProducto cancelarPorCliente(String idVenta) {
        VentaProducto venta = pedidoEditableDelCliente(idVenta);
        for (DetalleVenta d : venta.getDetalleVentas()) moverStock(d, d.getProductoCantidad());
        venta.setAprobado(false);
        venta.setCancelado(true);
        venta.setMotivoRechazo("Cancelado por el cliente");
        venta.setFechaRevision(new java.util.Date());
        venta.setRevisadoPor(emailActual());
        log.info("Pedido {} cancelado por el cliente", idVenta);
        return venta;
    }

    // Cambia cantidades de los productos que ya tiene el pedido (0 = quitar). No agrega productos nuevos.
    // shortcut: el link de MP anterior sigue vivo; si alguien paga con él, el monto no cuadra y queda "monto_distinto" para el admin
    @Transactional
    @Override
    public VentaProducto editarCantidades(String idVenta, java.util.Collection<ItemsRequest> items) {
        if (items == null || items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica las cantidades a cambiar");
        }
        VentaProducto venta = pedidoEditableDelCliente(idVenta);
        java.util.Map<String, DetalleVenta> porCodigo = new java.util.HashMap<>();
        for (DetalleVenta d : venta.getDetalleVentas()) porCodigo.put(d.getVarianteProducto().getCodigoVariante(), d);

        for (ItemsRequest item : items) {
            DetalleVenta d = porCodigo.get(item.getCodigoVariante());
            if (d == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El producto " + item.getCodigoVariante() + " no está en este pedido");
            }
            Integer nueva = item.getCantidadVariante();
            if (nueva == null || nueva < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cantidad inválida para " + item.getCodigoVariante());
            }
            int delta = d.getProductoCantidad() - nueva; // positivo = vuelve al stock
            if (delta != 0) moverStock(d, delta);
            d.setProductoCantidad(nueva);
            d.setPrecioTotal(Math.round(d.getPrecioUnitario() * nueva * 100) / 100.0);
        }

        List<DetalleVenta> quitados = venta.getDetalleVentas().stream().filter(d -> d.getProductoCantidad() == 0).toList();
        if (quitados.size() == venta.getDetalleVentas().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Para quitar todos los productos, cancela el pedido");
        }
        quitados.forEach(venta.getDetalleVentas()::remove);
        detalleVentaRepository.deleteAll(quitados);

        double subtotal = Math.round(venta.getDetalleVentas().stream().mapToDouble(DetalleVenta::getPrecioTotal).sum() * 100) / 100.0;
        double envio = venta.getCostoEnvio() == null ? 0 : venta.getCostoEnvio();
        if (venta.getLatitudEntrega() != null && venta.getLongitudEntrega() != null) {
            Envio.Cotizacion c = Envio.cotizar(sedeRepository.findByActivaTrue(), venta.getLatitudEntrega(), venta.getLongitudEntrega(), subtotal);
            venta.setSede(c.sede());
            venta.setDistanciaKm(c.distanciaKm());
            venta.setCostoEnvio(c.costoEnvio());
            venta.setMinutosMin(c.minutosMin());
            venta.setMinutosMax(c.minutosMax());
            envio = c.costoEnvio();
        }
        double total = Math.round((subtotal + envio) * 100) / 100.0;
        venta.setVentaTotal(total);
        if (venta.getPago() != null) venta.getPago().setMonto(total);
        if (venta.getMpPreferenceId() != null) {
            MercadoPagoService.Preferencia pref = mercadoPagoService.crearPreferencia(venta);
            venta.setMpPreferenceId(pref.id());
            venta.setMpInitPoint(pref.initPoint());
        }
        log.info("Pedido {} editado por el cliente: total {}", idVenta, total);
        return venta;
    }

    // Aprobar o rechazar un pedido pendiente. Rechazar exige motivo y devuelve el stock que el pedido había descontado.
    @Transactional
    @Override
    public VentaProducto revisar(String idVenta, RevisionPedidoRequest revision) {
        if (revision == null || revision.aprobado() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica si el pedido se aprueba o se rechaza");
        }
        String motivo = revision.motivo() == null ? "" : revision.motivo().trim();
        if (!revision.aprobado() && (motivo.length() < 10 || motivo.length() > 500)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Para rechazar escribe el motivo (entre 10 y 500 caracteres)");
        }
        VentaProducto venta = ventaProductoRepository.findById(idVenta)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado"));
        if (venta.getAprobado() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este pedido ya fue " + (venta.getAprobado() ? "aprobado" : "rechazado"));
        }
        if (!revision.aprobado()) {
            for (DetalleVenta d : venta.getDetalleVentas()) {
                VarianteProducto v = varianteProductoRepository.findForUpdate(d.getVarianteProducto().getCodigoVariante());
                if (v == null) continue;
                v.setStock((v.getStock() == null ? 0 : v.getStock()) + d.getProductoCantidad());
                v.setEstado(true); // se desactivó al quedar en 0
            }
        }
        venta.setAprobado(revision.aprobado());
        venta.setMotivoRechazo(revision.aprobado() ? null : motivo);
        venta.setFechaRevision(new java.util.Date());
        venta.setRevisadoPor(SecurityContextHolder.getContext().getAuthentication().getName());
        log.info("Pedido {} {} por {}", idVenta, revision.aprobado() ? "aprobado" : "rechazado", venta.getRevisadoPor());
        return venta;
    }
}
