package com.example.api.controller;

import com.example.api.entity.MedioPago;
import com.example.api.entity.MetodoPago;
import com.example.api.repository.MedioPagoRepository;
import com.example.api.repository.MetodoPagoRepository;
import com.example.api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/metodo-pago")
@RequiredArgsConstructor
public class MetodoController {

    private final MetodoPagoRepository metodoPagoRepository;
    private final MedioPagoRepository medioPagoRepository;
    private final UserRepository userRepository;
    private final com.example.api.repository.PagoRepository pagoRepository;

    @GetMapping("/medios")
    public List<MedioPago> medios() {
        return medioPagoRepository.findAll();
    }

    @GetMapping
    public List<MetodoPago> misMetodos(Authentication auth) {
        return metodoPagoRepository.findByPagoUsuario(userRepository.findByEmail(auth.getName()));
    }

    // Body: {"idMedio": 1, "datosPago": "999 888 777"}
    @PostMapping
    public MetodoPago registrar(@RequestBody Map<String, Object> body, Authentication auth) {
        Object idMedio = body.get("idMedio");
        Object datos = body.get("datosPago");
        if (idMedio == null || datos == null || datos.toString().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica el medio y los datos de pago");
        }
        MedioPago medio = medioPagoRepository.findById(Long.valueOf(idMedio.toString()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Medio de pago no existe"));
        MetodoPago metodo = new MetodoPago();
        metodo.setPagoUsuario(userRepository.findByEmail(auth.getName()));
        metodo.setMedioPago(medio);
        try {
            metodo.setDatosPago(MetodoPago.protegerDatos(medio.getNombreMedio(), datos.toString()));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
        return metodoPagoRepository.save(metodo);
    }

    // Solo el dueño puede borrarlo; si ya se usó en un pago se conserva por el historial
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long id, Authentication auth) {
        MetodoPago metodo = metodoPagoRepository.findByIdAndPagoUsuario(id, userRepository.findByEmail(auth.getName()));
        if (metodo == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Método de pago no encontrado");
        if (pagoRepository.existsByMetodoId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede eliminar: el método ya se usó en un pedido");
        }
        metodoPagoRepository.delete(metodo);
    }
}
