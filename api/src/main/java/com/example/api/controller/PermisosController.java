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

    @GetMapping("/permisos/catalogo")
    public List<PermisoInfo> catalogo() {
        return Arrays.stream(Role.Permiso.values()).map(p -> new PermisoInfo(p.name(), p.getModulo(), p.getDescripcion())).toList();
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

    private static PermisosUsuario permisosUsuario(Usuario u) {
        Set<String> deRol = u.getRoles().stream().flatMap(r -> r.getPermisos().stream()).collect(Collectors.toCollection(TreeSet::new));
        return new PermisosUsuario(u.getIdUser(), u.getEmail(), u.getNombreCompleto(),
                u.getRoles().stream().map(Rol::getNombreRol).collect(Collectors.toCollection(TreeSet::new)),
                deRol, new TreeSet<>(u.getPermisosExtra()), new TreeSet<>(u.getPermisosDenegados()), new TreeSet<>(u.permisosEfectivos()));
    }
}
