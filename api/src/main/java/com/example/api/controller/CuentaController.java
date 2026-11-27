package com.example.api.controller;

import com.example.api.entity.Role;
import com.example.api.entity.Usuario;
import com.example.api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/cuenta")
@RequiredArgsConstructor
public class CuentaController {

    private final UserRepository userRepository;

    // El front usa "permisos" para mostrar u ocultar botones
    @GetMapping("/me")
    public Map<String, Object> me(Authentication auth) {
        Usuario u = userRepository.findByEmail(auth.getName());
        Set<String> roles = Arrays.stream(Role.values()).map(Enum::name).collect(Collectors.toSet());
        Set<String> autoridades = u.getAuthorities().stream().map(GrantedAuthority::getAuthority).collect(Collectors.toSet());
        return Map.of(
                "email", u.getEmail(),
                "nombreCompleto", String.valueOf(u.getNombreCompleto()),
                "roles", autoridades.stream().filter(roles::contains).sorted().toList(),
                "permisos", autoridades.stream().filter(a -> !roles.contains(a)).sorted().toList());
    }
}
