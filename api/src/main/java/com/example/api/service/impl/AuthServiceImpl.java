package com.example.api.service.impl;

import com.example.api.agregates.constants.MapString;
import com.example.api.agregates.requests.SigninRequest;
import com.example.api.agregates.requests.SignupRequest;
import com.example.api.agregates.responses.ReniecResponse;
import com.example.api.agregates.responses.SigninResponse;
import com.example.api.configuration.RestClientConfig;
import com.example.api.entity.Role;
import com.example.api.entity.Rol;
import com.example.api.entity.Usuario;
import com.example.api.repository.RolRepository;
import com.example.api.repository.UserRepository;
import com.example.api.service.AuthService;
import com.example.api.service.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final RestClientConfig restClientConfig;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RolRepository rolRepository;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;


    @Override
    public Usuario signupUser(SignupRequest signupRequest) {
        // El cliente escribe sus datos, sin DNI; DNI + RENIEC solo para registrar admins
        String nombres = limpio(signupRequest.getNombres()), apPat = limpio(signupRequest.getApellidoPaterno()),
                apMat = limpio(signupRequest.getApellidoMaterno());
        if (nombres.isEmpty() || apPat.isEmpty() || apMat.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Completa nombres y apellidos");
        Usuario usuario = construir(signupRequest, nombres, apPat, apMat, null);
        Rol rol_user = getRoles(Role.USER);
        Set<Rol> roles = new HashSet<>();
        roles.add(rol_user);
        usuario.setRoles(roles);
        return userRepository.save(usuario);
    }

    @Override
    public Usuario signupAdmin(SignupRequest signupRequest) {
        // El primer admin se crea libre; después solo quien tenga ADMIN_CREAR
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean puedeCrear = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> Role.Permiso.ADMIN_CREAR.name().equals(a.getAuthority()));
        if (userRepository.existsByRolesNombreRol(Role.ADMIN.name()) && !puedeCrear) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN, "Solo un administrador puede crear otro administrador");
        }
        Usuario usuario = getEntity(signupRequest);
        Rol rol_admin = getRoles(Role.ADMIN);
        Rol rol_user = getRoles(Role.USER);
        Set<Rol> roles = new HashSet<>();
        roles.add(rol_admin);
        roles.add(rol_user);
        usuario.setRoles(roles);
        return userRepository.save(usuario);
    }

    @Override
    public SigninResponse signIn(SigninRequest signinRequest) {
        authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(
                signinRequest.getEmail(),signinRequest.getPassword()
        ));

        var Usuario = userRepository.findByEmail(signinRequest.getEmail());
        var token = jwtService.generateToken(Usuario, Usuario);
        var refreshToken = jwtService.generateRefreshToken(new HashMap<>(), Usuario);
        return SigninResponse.builder()
                .token(token)
                .refreshToken(refreshToken)
                .build();
    }

    // Canjea un refresh token válido (firma, tipo refresh, no vencido, usuario existente y activo) por un par nuevo.
    // shortcut: los refresh no se guardan en BD, así que cerrar sesión no los invalida; guardarlos si se necesita revocar
    @Override
    public SigninResponse refrescar(String refreshToken) {
        var vencida = new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tu sesión venció, vuelve a iniciar sesión");
        if (refreshToken == null || refreshToken.isBlank()) throw vencida;
        Usuario usuario;
        try {
            if (!jwtService.isRefreshToken(refreshToken)) throw vencida;
            usuario = userRepository.findByEmail(jwtService.extractUsername(refreshToken));
            if (usuario == null || !usuario.isEnabled() || !jwtService.validateToken(refreshToken, usuario)) throw vencida;
        } catch (io.jsonwebtoken.JwtException | IllegalArgumentException e) { // firma inválida, vencido o mal formado
            throw vencida;
        }
        return SigninResponse.builder()
                .token(jwtService.generateToken(usuario, usuario))
                .refreshToken(jwtService.generateRefreshToken(new HashMap<>(), usuario))
                .build();
    }

    @Override
    @Cacheable(value = "usuarios")
    public List<Usuario> listUsuarios() {
        System.out.println("CONSULTANDO EN LA BASE DE DATOS (POSTGRES SQL)");
        return userRepository.findAll();
    }

    public ReniecResponse getUserByDni(String numDoc){
        return restClientConfig.restClient().get()
                .uri(uriBuilder -> uriBuilder
                        .path("/v1/reniec/dni")
                        .queryParam("numero", numDoc)
                        .build())
                .retrieve()
                .body(ReniecResponse.class);
    };

    public Usuario getEntity(SignupRequest signupRequest){
        ReniecResponse r = getUserByDni(signupRequest.getNumDoc());
        return construir(signupRequest, r.getFirst_name(), r.getFirst_last_name(), r.getSecond_last_name(), r.getDocument_number());
    }

    private static String limpio(String s) { return s == null ? "" : s.trim(); }

    private Usuario construir(SignupRequest signupRequest, String nombres, String apPat, String apMat, String dni){
        return Usuario.builder()
                .nombreCompleto(apPat + " " + apMat + " " + nombres) // mismo orden que full_name de RENIEC
                .nombres(nombres)
                .apellidoPaterno(apPat)
                .apellidoMaterno(apMat)
                .documento(dni)
                .email(signupRequest.getEmail())
                .password(passwordEncoder.encode(signupRequest.getPassword()))
                .isAccountNonExpired(MapString.STATUS_ACTIVE)
                .isAccountNonLocked(MapString.STATUS_ACTIVE)
                .isCredentialsNonExpired(MapString.STATUS_ACTIVE)
                .isEnabled(MapString.STATUS_ACTIVE)
                .build();
    }

    public Rol getRoles(Role role){
        return rolRepository.findByNombreRol(role.name());
    }

}
