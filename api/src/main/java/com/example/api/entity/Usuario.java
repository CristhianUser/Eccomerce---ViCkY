package com.example.api.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import org.jspecify.annotations.Nullable;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Table(name = "usuarios")
public class Usuario implements UserDetails {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long idUser;
    private String documento;
    private String nombres;
    private String apellidoPaterno;
    private String apellidoMaterno;
    private String nombreCompleto;
    private String email;
    @JsonIgnore
    private String password;
    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "user_roles",
    joinColumns = @JoinColumn(name = "idUser"),
    inverseJoinColumns = @JoinColumn(name = "idRol"))
    private Set<Rol> roles = new HashSet<>();
    private boolean isAccountNonExpired;
    private boolean isAccountNonLocked;
    private boolean isCredentialsNonExpired;
    private boolean isEnabled;
    @OneToMany(mappedBy = "usuario", cascade = CascadeType.ALL)
    @JsonIgnore
    private Set<VentaProducto> pedidos = new HashSet<>();
    @OneToMany(mappedBy = "pagoUsuario", cascade = CascadeType.ALL)
    @JsonIgnore
    private Set<MetodoPago> metodoPagos = new HashSet<>();
    // Ajustes por usuario sobre lo que dan sus roles
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "usuario_permisos_extra", joinColumns = @JoinColumn(name = "idUser"))
    @Column(name = "permiso")
    @JsonIgnore
    @Builder.Default
    private Set<String> permisosExtra = new HashSet<>();
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "usuario_permisos_denegados", joinColumns = @JoinColumn(name = "idUser"))
    @Column(name = "permiso")
    @JsonIgnore
    @Builder.Default
    private Set<String> permisosDenegados = new HashSet<>();

    // Permisos efectivos = (permisos de sus roles + extra) - denegados
    public Set<String> permisosEfectivos() {
        Set<String> p = roles.stream().flatMap(r -> r.getPermisos().stream()).collect(Collectors.toCollection(HashSet::new));
        p.addAll(permisosExtra);
        p.removeAll(permisosDenegados);
        return p;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        // Autoridades = nombres de rol + permisos efectivos (hasAuthority("PRODUCTO_CREAR"), etc.)
        return java.util.stream.Stream.concat(roles.stream().map(Rol::getNombreRol), permisosEfectivos().stream())
                .distinct()
                .map(SimpleGrantedAuthority::new)
                .collect(Collectors.toList());
    }

    @Override
    public @Nullable String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return isAccountNonExpired;
    }

    @Override
    public boolean isAccountNonLocked() {
        return isAccountNonLocked;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return isCredentialsNonExpired;
    }

    @Override
    public boolean isEnabled() {
        return isEnabled;
    }
}
