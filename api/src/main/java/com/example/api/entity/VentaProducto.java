package com.example.api.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.Date;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
@Entity
public class VentaProducto {
    @Id
    private String idVenta = UUID.randomUUID().toString().replace("-","").substring(0,10);
    @OneToMany(mappedBy = "ventaProducto", cascade = CascadeType.ALL)
    private Set<DetalleVenta> detalleVentas = new HashSet<>();
    private Double ventaTotal;
    @OneToOne
    @JoinColumn(name = "pago_id")
    private Pago pago;
    private Date fechaCreacion = new Date(System.currentTimeMillis());
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Usuario usuario;
    private Boolean aprobado; // null = pendiente de revisión
    private Boolean cancelado; // true = el cliente lo canceló (aprobado queda en false)
    @Column(length = 500)
    private String motivoRechazo;
    private Date fechaRevision;
    private String revisadoPor;
    // Entrega: copia de la dirección del cliente al momento del pedido
    private String direccionEntrega;
    @Column(length = 300)
    private String referenciaEntrega;
    private Double latitudEntrega;
    private Double longitudEntrega;
    @ManyToOne
    @JoinColumn(name = "sede_id")
    private Sede sede;
    private Double distanciaKm;
    private Double costoEnvio; // ya incluido en ventaTotal
    private Integer minutosMin;
    private Integer minutosMax;
    // Mercado Pago (Checkout Pro); null en pedidos pagados con un método guardado
    private String mpPreferenceId;
    @Column(length = 500)
    private String mpInitPoint; // link de pago, para reintentar
    private String mpPaymentId;
    private String mpEstado; // approved, pending, in_process, rejected, monto_distinto

    public void vincularDetalle(DetalleVenta detalleVenta){
        detalleVenta.setVentaProducto(this);
        detalleVentas.add(detalleVenta);
    }
}
