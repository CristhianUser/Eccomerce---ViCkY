package com.example.api.configuration;

import com.example.api.entity.*;
import com.example.api.repository.CategoriaRepository;
import com.example.api.repository.GeneroRepository;
import com.example.api.repository.MedioPagoRepository;
import com.example.api.repository.RolRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Configuration;

import java.util.HashSet;
import java.util.Set;

@Configuration
@RequiredArgsConstructor
public class Initializer implements CommandLineRunner {

    private final RolRepository rolRepository;
    private final CategoriaRepository categoriaRepository;
    private final GeneroRepository generoRepository;
    private final MedioPagoRepository medioPagoRepository;
    private final com.example.api.repository.MetodoPagoRepository metodoPagoRepository;
    private final com.example.api.repository.UserRepository userRepository;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    // Admin base: credenciales en application.properties (no se sube a git); vacío = no se crea
    @org.springframework.beans.factory.annotation.Value("${app.admin.email:}")
    private String adminEmail;
    @org.springframework.beans.factory.annotation.Value("${app.admin.password:}")
    private String adminPassword;

    @Override
    public void run(String... args) throws Exception {
        // Permisos que aún no existen en la BD (ADMIN los recibe todos al sembrarse): se suman a los roles que los traen de inicio
        Rol adminBd = rolRepository.findByNombreRol(Role.ADMIN.name());
        Set<String> nuevos = new HashSet<>();
        if (adminBd != null) {
            for (Role.Permiso p : Role.Permiso.values()) if (!adminBd.getPermisos().contains(p.name())) nuevos.add(p.name());
        }
        for (Role role : Role.values()) {
            Rol existente = rolRepository.findByNombreRol(role.name());
            final Rol rol = existente != null ? existente : new Rol();
            rol.setNombreRol(role.name());
            // Solo siembra si está vacío: lo que se edite en el panel no se pisa al reiniciar
            if (rol.getPermisos().isEmpty()) {
                role.getPermisosIniciales().forEach(p -> rol.getPermisos().add(p.name()));
            } else {
                role.getPermisosIniciales().stream().map(Enum::name).filter(nuevos::contains).forEach(rol.getPermisos()::add);
            }
            rolRepository.save(rol);
        }

        if (!adminEmail.isBlank() && !adminPassword.isBlank() && userRepository.findByEmail(adminEmail) == null) {
            Usuario admin = new Usuario();
            admin.setEmail(adminEmail);
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setNombres("Administrador");
            admin.setApellidoPaterno("Vicky");
            admin.setApellidoMaterno("");
            admin.setNombreCompleto("Administrador Vicky");
            admin.setAccountNonExpired(true);
            admin.setAccountNonLocked(true);
            admin.setCredentialsNonExpired(true);
            admin.setEnabled(true);
            admin.setRoles(new HashSet<>(Set.of(rolRepository.findByNombreRol(Role.ADMIN.name()), rolRepository.findByNombreRol(Role.USER.name()))));
            userRepository.save(admin);
            System.out.println("Admin base creado: " + adminEmail);
        }

        if (categoriaRepository.count() == 0){
            Categorias c1 = new Categorias();
            c1.setNombreCategoria(CategoriasProducto.GORROS.name());
            Categorias c2 = new Categorias();
            c2.setNombreCategoria(CategoriasProducto.CAMISAS.name());
            Categorias c3 = new Categorias();
            c3.setNombreCategoria(CategoriasProducto.POLOS.name());
            Categorias c4 = new Categorias();
            c4.setNombreCategoria(CategoriasProducto.CASACAS.name());
            Categorias c5 = new Categorias();
            c5.setNombreCategoria(CategoriasProducto.BUZOS.name());
            Categorias c6 = new Categorias();
            c6.setNombreCategoria(CategoriasProducto.JEANS.name());
            Categorias c7 = new Categorias();
            c7.setNombreCategoria(CategoriasProducto.SHORT.name());
            Categorias c8 = new Categorias();
            c8.setNombreCategoria(CategoriasProducto.ZAPATILLAS.name());
            Categorias c9 = new Categorias();
            c9.setNombreCategoria(CategoriasProducto.ZAPATOS.name());
            Set<Categorias> categoriasRopa = new HashSet<>();
            categoriasRopa.add(c1);
            categoriasRopa.add(c2);
            categoriasRopa.add(c3);
            categoriasRopa.add(c4);
            categoriasRopa.add(c5);
            categoriasRopa.add(c6);
            categoriasRopa.add(c7);
            categoriasRopa.add(c8);
            categoriasRopa.add(c9);
            categoriaRepository.saveAll(categoriasRopa);
            System.out.println("Categorias creadas correctamente");
        }

        if (generoRepository.count() == 0){
            Generos g1 = new Generos();
            g1.setNombreGenero(TiposProducto.M.name());
            Generos g2 = new Generos();
            g2.setNombreGenero(TiposProducto.U.name());
            Generos g3 = new Generos();
            g3.setNombreGenero(TiposProducto.V.name());
            Set<Generos> generos = new HashSet<>();
            generos.add(g1);
            generos.add(g2);
            generos.add(g3);
            generoRepository.saveAll(generos);
            System.out.println("Generos creados correctamente");
        }

        if(medioPagoRepository.count() == 0){
            MedioPago medio1 = new MedioPago();
            medio1.setNombreMedio(MediosPago.BBVA.name());
            MedioPago medio2 = new MedioPago();
            medio2.setNombreMedio(MediosPago.BCP.name());
            MedioPago medio3 = new MedioPago();
            medio3.setNombreMedio(MediosPago.INTERBANK.name());
            MedioPago medio4 = new MedioPago();
            medio4.setNombreMedio(MediosPago.YAPE.name());
            MedioPago medio5 = new MedioPago();
            medio5.setNombreMedio(MediosPago.PLIN.name());
            Set<MedioPago> mediosPago = new HashSet<>();
            mediosPago.add(medio1);
            mediosPago.add(medio2);
            mediosPago.add(medio3);
            mediosPago.add(medio4);
            mediosPago.add(medio5);
            medioPagoRepository.saveAll(mediosPago);
            System.out.println("Medios de pago creados correctamente");
        }

    
        // Métodos guardados antes de enmascarar: se dejan solo los 4 últimos dígitos
        for (MetodoPago m : metodoPagoRepository.findAll()) {
            String nombre = m.getMedioPago() == null ? "" : m.getMedioPago().getNombreMedio();
            if ("YAPE".equals(nombre) || "PLIN".equals(nombre) || m.getDatosPago() == null || m.getDatosPago().startsWith("•")) continue;
            String digitos = m.getDatosPago().replaceAll("\\D", "");
            m.setDatosPago(digitos.length() >= 4 ? "•••• " + digitos.substring(digitos.length() - 4) : "••••");
            metodoPagoRepository.save(m);
        }
    }
}
