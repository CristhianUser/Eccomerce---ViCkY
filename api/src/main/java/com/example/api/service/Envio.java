package com.example.api.service;

import com.example.api.entity.Sede;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

// Cálculo del envío por motorizado desde la sede activa más cercana.
// shortcut: distancia en línea recta × 1.3 para aproximar calles; usar OpenRouteService si se necesita la ruta real
public final class Envio {

    public static final double MAX_KM = 15;
    public static final double COSTO_BASE = 5;
    public static final double COSTO_POR_KM = 1;
    public static final double GRATIS_DESDE = 199;
    static final int MINUTOS_PREPARACION = 20;
    static final double KM_POR_HORA = 20;
    static final double FACTOR_CALLES = 1.3;

    public record Cotizacion(Sede sede, double distanciaKm, double costoEnvio, int minutosMin, int minutosMax) {}

    private Envio() {}

    public static Cotizacion cotizar(List<Sede> sedesActivas, double lat, double lng, double subtotal) {
        Sede cercana = null;
        double km = Double.MAX_VALUE;
        for (Sede s : sedesActivas) {
            double d = kmEnLineaRecta(lat, lng, s.getLatitud(), s.getLongitud()) * FACTOR_CALLES;
            if (d < km) { km = d; cercana = s; }
        }
        if (cercana == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Por ahora no hay sedes activas para hacer envíos");
        }
        km = Math.round(km * 10) / 10.0;
        if (km > MAX_KM) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Tu dirección está a " + km + " km de la sede más cercana; solo entregamos hasta " + (int) MAX_KM + " km");
        }
        double costo = subtotal >= GRATIS_DESDE ? 0 : Math.round((COSTO_BASE + km * COSTO_POR_KM) * 100) / 100.0;
        int minutos = MINUTOS_PREPARACION + (int) Math.ceil(km / KM_POR_HORA * 60);
        int min = (int) (Math.ceil(minutos / 5.0) * 5);
        return new Cotizacion(cercana, km, costo, min, min + 20);
    }

    // Fórmula de Haversine
    static double kmEnLineaRecta(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1), dLng = Math.toRadians(lng2 - lng1);
        double a = Math.pow(Math.sin(dLat / 2), 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.pow(Math.sin(dLng / 2), 2);
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
