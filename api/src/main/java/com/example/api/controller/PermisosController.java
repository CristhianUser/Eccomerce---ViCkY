package com.example.api.controller;

import com.example.api.entity.Rol;
import com.example.api.entity.Role;
import com.example.api.entity.Usuario;
import com.example.api.repository.RolRepository;
import com.example.api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.stream.Collectors;

// Configuración de "quién ve qué módulo": permisos por rol y ajustes por usuario (extra / denegados).
// La seguridad (PERMISOS_GESTIONAR) está en SecurityConfig.
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class PermisosController {

    private static final String GESTIONAR = Role.Permiso.PERMISOS_GESTIONAR.name();

    private final RolRepository rolRepository;
    private final UserRepository userRepository;

    public record PermisoInfo(String codigo, String modulo, String descripcion) {}
    public record RolAdmin(Long idRol, String nombreRol, Set<String> permisos) {}
    public record PermisosUsuario(Long idUser, String email, String nombreCompleto, Set<String> roles,
                                  Set<String> permisosRol, Set<String> extra, Set<String> denegados, Set<String> efectivos) {}
    public record PermisosRequest(Set<String> permisos) {}
    public record AjustesRequest(Set<String> extra, Set<String> denegados) {}
    public record RolesRequest(Set<String> roles) {}
    // estado: "rol" = sigue a sus roles, "permitir" = extra, "denegar" = denegado; tiene = permiso efectivo
    public record UsuarioAsignado(Long idUser, String nombreCompleto, String email, Set<String> roles,
                                  boolean porRol, String estado, boolean tiene) {}
    public record Asignaciones(String codigo, List<RolAdmin> rolesConPermiso, List<UsuarioAsignado> usuarios) {}
    public record EstadoRequest(String estado) {}

    @GetMapping("/permisos/catalogo")
    public List<PermisoInfo> catalogo() {
        return Arrays.stream(Role.Permiso.values()).map(p -> new PermisoInfo(p.name(), p.getModulo(), p.getDescripcion())).toList();
    }

    // Quién tiene un permiso: roles que lo incluyen y todos los usuarios con su estado para ese permiso
    @GetMapping("/permisos/{codigo}/asignaciones")
    @Transactional(readOnly = true)
    public Asignaciones asignaciones(@PathVariable String codigo) {
        validarPermisos(Set.of(codigo));
        List<RolAdmin> rs = rolRepository.findAll().stream().filter(r -> r.getPermisos().contains(codigo))
                .sorted(Comparator.comparing(Rol::getIdRol)).map(PermisosController::rolAdmin).toList();
        // shortcut: carga todos los usuarios en memoria; paginar si pasan de unos miles
        List<UsuarioAsignado> us = userRepository.findAll().stream().map(u -> asignado(u, codigo))
                .sorted(Comparator.comparing(UsuarioAsignado::tiene).reversed().thenComparing(UsuarioAsignado::nombreCompleto, Comparator.nullsLast(String::compareToIgnoreCase)))
                .toList();
        return new Asignaciones(codigo, rs, us);
    }

    @PutMapping("/users/{idUser}/permisos/{codigo}")
    @Transactional
    @CacheEvict(value = "usuarios", allEntries = true)
    public UsuarioAsignado estadoPermiso(@PathVariable Long idUser, @PathVariable String codigo, @RequestBody EstadoRequest body, @AuthenticationPrincipal Usuario yo) {
        validarPermisos(Set.of(codigo));
        Usuario u = buscar(idUser);
        String estado = body == null ? null : body.estado();
        if (!Set.of("rol", "permitir", "denegar").contains(estado)) throw bad("Estado inválido: usa rol, permitir o denegar");
        u.getPermisosExtra().remove(codigo);
        u.getPermisosDenegados().remove(codigo);
        if ("permitir".equals(estado)) u.getPermisosExtra().add(codigo);
        if ("denegar".equals(estado)) u.getPermisosDenegados().add(codigo);
        userRepository.save(u);
        noQuedarmeSinAcceso(yo.getIdUser());
        return asignado(u, codigo);
    }

    @GetMapping("/roles")
    public List<RolAdmin> roles() {
        return rolRepository.findAll().stream().sorted(Comparator.comparing(Rol::getIdRol)).map(PermisosController::rolAdmin).toList();
    }

    @PutMapping("/roles/{idRol}/permisos")
    @Transactional
    @CacheEvict(value = "usuarios", allEntries = true)
    public RolAdmin permisosRol(@PathVariable Long idRol, @RequestBody PermisosRequest body, @AuthenticationPrincipal Usuario yo) {
        Rol rol = rolRepository.findById(idRol).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rol no encontrado"));
        Set<String> permisos = validarPermisos(body.permisos());
        if (Role.ADMIN.name().equals(rol.getNombreRol()) && !permisos.contains(GESTIONAR))
            throw bad("El rol ADMIN siempre debe poder gestionar permisos");
        rol.getPermisos().clear();
        rol.getPermisos().addAll(permisos);
        rolRepository.save(rol);
        noQuedarmeSinAcceso(yo.getIdUser());
        return rolAdmin(rol);
    }

    @GetMapping("/users/{idUser}/permisos")
    public PermisosUsuario permisosUsuario(@PathVariable Long idUser) {
        return permisosUsuario(buscar(idUser));
    }

    @PutMapping("/users/{idUser}/permisos")
    @Transactional
    @CacheEvict(value = "usuarios", allEntries = true)
    public PermisosUsuario ajustes(@PathVariable Long idUser, @RequestBody AjustesRequest body, @AuthenticationPrincipal Usuario yo) {
        Usuario u = buscar(idUser);
        Set<String> extra = validarPermisos(body.extra()), denegados = validarPermisos(body.denegados());
        extra.removeAll(denegados); // si viene en ambos, gana denegar
        u.getPermisosExtra().clear();
        u.getPermisosExtra().addAll(extra);
        u.getPermisosDenegados().clear();
        u.getPermisosDenegados().addAll(denegados);
        userRepository.save(u);
        noQuedarmeSinAcceso(yo.getIdUser());
        return permisosUsuario(u);
    }

    @PutMapping("/users/{idUser}/roles")
    @Transactional
    @CacheEvict(value = "usuarios", allEntries = true)
    public PermisosUsuario rolesUsuario(@PathVariable Long idUser, @RequestBody RolesRequest body, @AuthenticationPrincipal Usuario yo) {
        Usuario u = buscar(idUser);
        if (body.roles() == null || body.roles().isEmpty()) throw bad("El usuario debe tener al menos un rol");
        Set<Rol> roles = new HashSet<>();
        for (String nombre : body.roles()) {
            Rol r = rolRepository.findByNombreRol(nombre);
            if (r == null) throw bad("Rol desconocido: " + nombre);
            roles.add(r);
        }
        u.getRoles().clear();
        u.getRoles().addAll(roles);
        userRepository.save(u);
        noQuedarmeSinAcceso(yo.getIdUser());
        return permisosUsuario(u);
    }

    // Revisa con los datos ya guardados en esta transacción; si falla, el rollback deshace el cambio
    private void noQuedarmeSinAcceso(Long miId) {
        userRepository.flush();
        if (!buscar(miId).permisosEfectivos().contains(GESTIONAR))
            throw bad("No puedes quitarte a ti mismo el permiso de gestionar permisos");
    }

    private Set<String> validarPermisos(Set<String> codigos) {
        Set<String> validos = Arrays.stream(Role.Permiso.values()).map(Enum::name).collect(Collectors.toSet());
        Set<String> out = new HashSet<>(codigos == null ? Set.of() : codigos);
        for (String c : out) if (!validos.contains(c)) throw bad("Permiso desconocido: " + c);
        return out;
    }

    private Usuario buscar(Long idUser) {
        return userRepository.findById(idUser).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado"));
    }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }

    private static RolAdmin rolAdmin(Rol r) { return new RolAdmin(r.getIdRol(), r.getNombreRol(), new TreeSet<>(r.getPermisos())); }

    private static UsuarioAsignado asignado(Usuario u, String codigo) {
        boolean porRol = u.getRoles().stream().anyMatch(r -> r.getPermisos().contains(codigo));
        String estado = u.getPermisosDenegados().contains(codigo) ? "denegar" : u.getPermisosExtra().contains(codigo) ? "permitir" : "rol";
        return new UsuarioAsignado(u.getIdUser(), u.getNombreCompleto(), u.getEmail(),
                u.getRoles().stream().map(Rol::getNombreRol).collect(Collectors.toCollection(TreeSet::new)),
                porRol, estado, u.permisosEfectivos().contains(codigo));
    }

    private static PermisosUsuario permisosUsuario(Usuario u) {
        Set<String> deRol = u.getRoles().stream().flatMap(r -> r.getPermisos().stream()).collect(Collectors.toCollection(TreeSet::new));
        return new PermisosUsuario(u.getIdUser(), u.getEmail(), u.getNombreCompleto(),
                u.getRoles().stream().map(Rol::getNombreRol).collect(Collectors.toCollection(TreeSet::new)),
                deRol, new TreeSet<>(u.getPermisosExtra()), new TreeSet<>(u.getPermisosDenegados()), new TreeSet<>(u.permisosEfectivos()));
    }
}
