package com.example.api.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class MetodoPago {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "usuario")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Usuario pagoUsuario;
    @ManyToOne
    @JoinColumn(name = "id_medio")
    private MedioPago medioPago;
    private String datosPago;

    // Nunca se guarda el número completo de tarjeta o cuenta: solo los 4 últimos dígitos.
    // Yape/Plin guardan el celular, que hace falta para verificar el pago.
    public static String protegerDatos(String medio, String datos) {
        String digitos = datos == null ? "" : datos.replaceAll("\\D", "");
        if ("YAPE".equals(medio) || "PLIN".equals(medio)) {
            if (!digitos.matches("9\\d{8}")) throw new IllegalArgumentException("El celular debe tener 9 dígitos y empezar con 9");
            return digitos.substring(0, 3) + " " + digitos.substring(3, 6) + " " + digitos.substring(6);
        }
        if (digitos.length() < 8 || digitos.length() > 20) throw new IllegalArgumentException("Número de tarjeta o cuenta inválido");
        return "•••• " + digitos.substring(digitos.length() - 4);
    }
}
