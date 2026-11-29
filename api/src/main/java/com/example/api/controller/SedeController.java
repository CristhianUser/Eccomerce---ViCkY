package com.example.api.controller;

import com.example.api.entity.Sede;
import com.example.api.repository.SedeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/sedes")
@RequiredArgsConstructor
public class SedeController {

    private final SedeRepository sedeRepository;

    @GetMapping
    public List<Sede> listar() {
        return sedeRepository.findAll();
    }

    // Body: {"nombre":"Sede Miraflores","direccion":"Av. Larco 123","latitud":-12.12,"longitud":-77.03,"activa":true}
    @PostMapping
    public Sede crear(@RequestBody Sede body) {
        Sede sede = new Sede();
        copiar(body, sede);
        return sedeRepository.save(sede);
    }

    @PutMapping("/{id}")
    public Sede editar(@PathVariable Long id, @RequestBody Sede body) {
        Sede sede = sedeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sede no encontrada"));
        copiar(body, sede);
        return sedeRepository.save(sede);
    }

    // Los pedidos que ya la usaron la referencian: se desactiva en vez de borrarla
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desactivar(@PathVariable Long id) {
        Sede sede = sedeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sede no encontrada"));
        sede.setActiva(false);
        sedeRepository.save(sede);
    }

    private static void copiar(Sede origen, Sede destino) {
        if (origen == null || origen.getNombre() == null || origen.getNombre().isBlank()
                || origen.getDireccion() == null || origen.getDireccion().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica el nombre y la dirección de la sede");
        }
        DireccionController.validarCoordenadas(origen.getLatitud(), origen.getLongitud());
        destino.setNombre(origen.getNombre().trim());
        destino.setDireccion(origen.getDireccion().trim());
        destino.setLatitud(origen.getLatitud());
        destino.setLongitud(origen.getLongitud());
        destino.setActiva(origen.getActiva() == null || origen.getActiva());
    }
}
