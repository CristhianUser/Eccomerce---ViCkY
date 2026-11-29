package com.example.api.controller;

import com.example.api.entity.Direccion;
import com.example.api.entity.Usuario;
import com.example.api.repository.DireccionRepository;
import com.example.api.repository.SedeRepository;
import com.example.api.repository.UserRepository;
import com.example.api.service.Envio;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/direcciones")
@RequiredArgsConstructor
public class DireccionController {

    private final DireccionRepository direccionRepository;
    private final SedeRepository sedeRepository;
    private final UserRepository userRepository;

    @GetMapping
    public List<Direccion> misDirecciones(Authentication auth) {
        return direccionRepository.findByUsuarioOrderByIdDesc(userRepository.findByEmail(auth.getName()));
    }

    // Body: {"etiqueta":"Casa","direccion":"Jr. Lima 456","distrito":"Surco","referencia":"Puerta verde","latitud":-12.1,"longitud":-77.0}
    @PostMapping
    public Direccion registrar(@RequestBody Direccion body, Authentication auth) {
        if (body == null || body.getDireccion() == null || body.getDireccion().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escribe la dirección de entrega");
        }
        validarCoordenadas(body.getLatitud(), body.getLongitud());
        Direccion d = new Direccion();
        d.setEtiqueta(body.getEtiqueta() == null || body.getEtiqueta().isBlank() ? "Mi dirección" : body.getEtiqueta().trim());
        d.setDireccion(body.getDireccion().trim());
        d.setDistrito(body.getDistrito() == null ? null : body.getDistrito().trim());
        d.setReferencia(body.getReferencia() == null ? null : body.getReferencia().trim());
        d.setLatitud(body.getLatitud());
        d.setLongitud(body.getLongitud());
        d.setUsuario(userRepository.findByEmail(auth.getName()));
        return direccionRepository.save(d);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long id, Authentication auth) {
        direccionRepository.delete(buscarMia(id, auth));
    }

    // Vista previa del envío para el carrito; el monto real se vuelve a calcular al crear el pedido
    @GetMapping("/{id}/envio")
    public Envio.Cotizacion envio(@PathVariable Long id, @RequestParam(defaultValue = "0") double subtotal, Authentication auth) {
        Direccion d = buscarMia(id, auth);
        return Envio.cotizar(sedeRepository.findByActivaTrue(), d.getLatitud(), d.getLongitud(), subtotal);
    }

    private Direccion buscarMia(Long id, Authentication auth) {
        Usuario u = userRepository.findByEmail(auth.getName());
        Direccion d = direccionRepository.findByIdAndUsuario(id, u);
        if (d == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Dirección no encontrada");
        return d;
    }

    static void validarCoordenadas(Double lat, Double lng) {
        if (lat == null || lng == null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Marca la ubicación en el mapa");
        }
    }
}
