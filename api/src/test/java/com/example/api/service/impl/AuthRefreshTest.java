package com.example.api.service.impl;

import com.example.api.entity.Usuario;
import com.example.api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.Base64;
import java.util.HashMap;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthRefreshTest {

    JwtServiceImpl jwt = new JwtServiceImpl();
    UserRepository userRepo = mock(UserRepository.class);
    AuthServiceImpl auth = new AuthServiceImpl(null, userRepo, null, null, null, jwt);
    Usuario usuario = new Usuario();

    AuthRefreshTest() {
        ReflectionTestUtils.setField(jwt, "keySignature", Base64.getEncoder().encodeToString(new byte[64]));
        usuario.setEmail("a@b.com");
        usuario.setEnabled(true);
        when(userRepo.findByEmail("a@b.com")).thenReturn(usuario);
    }

    @Test
    void canjeaRefreshPorTokensNuevos() {
        var r = auth.refrescar(jwt.generateRefreshToken(new HashMap<>(), usuario));
        assertFalse(jwt.isRefreshToken(r.getToken()));
        assertTrue(jwt.isRefreshToken(r.getRefreshToken()));
        assertEquals("a@b.com", jwt.extractUsername(r.getToken()));
    }

    @Test
    void rechazaTokenDeAccesoBasuraOUsuarioInactivo() {
        String acceso = jwt.generateToken(usuario, usuario);
        assertThrows(ResponseStatusException.class, () -> auth.refrescar(acceso));
        assertThrows(ResponseStatusException.class, () -> auth.refrescar("no.es.jwt"));
        assertThrows(ResponseStatusException.class, () -> auth.refrescar(null));
        String refresh = jwt.generateRefreshToken(new HashMap<>(), usuario);
        usuario.setEnabled(false);
        assertThrows(ResponseStatusException.class, () -> auth.refrescar(refresh));
    }
}
