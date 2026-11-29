package com.example.api.controller;

import com.example.api.entity.Rol;
import com.example.api.entity.Usuario;
import com.example.api.repository.RolRepository;
import com.example.api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

class PermisosControllerTest {

    @Test
    void estadoPermisoPermitirDenegarYVolverARol() {
        Rol user = new Rol(1L, "USER", new HashSet<>(Set.of("PEDIDO_VER")));
        Rol admin = new Rol(3L, "ADMIN", new HashSet<>(Set.of("PERMISOS_GESTIONAR")));
        Usuario u = Usuario.builder().idUser(1L).nombreCompleto("Ana").roles(new HashSet<>(Set.of(user)))
                .permisosExtra(new HashSet<>()).permisosDenegados(new HashSet<>()).build();
        Usuario yo = Usuario.builder().idUser(2L).nombreCompleto("Admin").roles(new HashSet<>(Set.of(admin)))
                .permisosExtra(new HashSet<>()).permisosDenegados(new HashSet<>()).build();
        RolRepository rr = Mockito.mock(RolRepository.class);
        UserRepository ur = Mockito.mock(UserRepository.class);
        when(ur.findById(1L)).thenReturn(Optional.of(u));
        when(ur.findById(2L)).thenReturn(Optional.of(yo));
        when(ur.findAll()).thenReturn(List.of(u, yo));
        when(rr.findAll()).thenReturn(List.of(user, admin));
        var c = new PermisosController(rr, ur);

        var r = c.estadoPermiso(1L, "PRODUCTO_CREAR", new PermisosController.EstadoRequest("permitir"), yo);
        assertTrue(r.tiene()); assertFalse(r.porRol()); assertEquals("permitir", r.estado());

        r = c.estadoPermiso(1L, "PEDIDO_VER", new PermisosController.EstadoRequest("denegar"), yo);
        assertFalse(r.tiene()); assertTrue(r.porRol()); assertEquals("denegar", r.estado());

        r = c.estadoPermiso(1L, "PEDIDO_VER", new PermisosController.EstadoRequest("rol"), yo);
        assertTrue(r.tiene()); assertEquals("rol", r.estado());

        var a = c.asignaciones("PEDIDO_VER");
        assertEquals(List.of(1L), a.rolesConPermiso().stream().map(PermisosController.RolAdmin::idRol).toList());
        assertTrue(a.usuarios().get(0).tiene()); // los que tienen el permiso van primero

        assertThrows(ResponseStatusException.class, () -> c.estadoPermiso(1L, "PEDIDO_VER", new PermisosController.EstadoRequest("x"), yo));
        assertThrows(ResponseStatusException.class, () -> c.asignaciones("NO_EXISTE"));
        // no puedo denegarme a mí mismo gestionar permisos
        assertThrows(ResponseStatusException.class, () -> c.estadoPermiso(2L, "PERMISOS_GESTIONAR", new PermisosController.EstadoRequest("denegar"), yo));
    }
}
