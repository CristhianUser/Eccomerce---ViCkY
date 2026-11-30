package com.example.api.service.impl;

import com.example.api.agregates.requests.SignupRequest;
import com.example.api.configuration.RestClientConfig;
import com.example.api.entity.Usuario;
import com.example.api.repository.RolRepository;
import com.example.api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SignupUserTest {

    RestClientConfig reniec = mock(RestClientConfig.class);
    UserRepository userRepo = mock(UserRepository.class);
    PasswordEncoder encoder = mock(PasswordEncoder.class);
    AuthServiceImpl auth = new AuthServiceImpl(reniec, userRepo, encoder, mock(RolRepository.class), null, null);

    SignupRequest req(String nombres) {
        SignupRequest r = new SignupRequest();
        r.setNombres(nombres);
        r.setApellidoPaterno(" Perez ");
        r.setApellidoMaterno("Diaz");
        r.setEmail("a@b.com");
        r.setPassword("x");
        return r;
    }

    @Test
    void clienteSeRegistraConSusDatosSinConsultarReniec() {
        when(userRepo.save(any())).thenAnswer(i -> i.getArgument(0));
        Usuario u = auth.signupUser(req("Ana Maria"));
        assertEquals("Perez Diaz Ana Maria", u.getNombreCompleto());
        assertNull(u.getDocumento());
        verifyNoInteractions(reniec);
    }

    @Test
    void rechazaNombresVacios() {
        assertThrows(ResponseStatusException.class, () -> auth.signupUser(req(" ")));
        verify(userRepo, never()).save(any());
    }
}
