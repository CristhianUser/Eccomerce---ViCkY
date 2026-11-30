package com.example.api.configuration;

import com.example.api.agregates.constants.MapString;
import com.example.api.entity.Role;
import com.example.api.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final UserService userService;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    @org.springframework.beans.factory.annotation.Value("${app.front-url:http://localhost:5173}")
    private String frontUrl;

    // Orígenes extra separados por coma, admite comodín (p. ej. las vistas previas https://*-usuario.vercel.app)
    @org.springframework.beans.factory.annotation.Value("${app.cors-extra-origins:}")
    private List<String> corsExtra;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity httpSecurity) throws Exception{

        httpSecurity.csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                // Sin token válido = 401 (el front intenta renovar la sesión); con token pero sin permiso sigue siendo 403
                .exceptionHandling(e -> e.authenticationEntryPoint(new org.springframework.security.web.authentication.HttpStatusEntryPoint(org.springframework.http.HttpStatus.UNAUTHORIZED)))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(MapString.ENDPOINT_AUTHENTICATION).permitAll()
                        .requestMatchers("/api/v1/key/**").permitAll()
                        .requestMatchers("/error").permitAll() // si no, cualquier 500 llega como 403
                        // Catálogo público: solo lectura
                        .requestMatchers(org.springframework.http.HttpMethod.GET, MapString.ENDPOINT_PRODUCTS).permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.PATCH, "/api/v1/products/variante/*/stock").hasAuthority(Role.Permiso.STOCK_ACTUALIZAR.name())
                        .requestMatchers(org.springframework.http.HttpMethod.DELETE, "/api/v1/products/variante/*").hasAuthority(Role.Permiso.VARIANTE_ELIMINAR.name())
                        .requestMatchers(MapString.ENDPOINT_PRODUCTS).hasAuthority(Role.Permiso.PRODUCTO_CREAR.name())
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/orders/todos").hasAuthority(Role.Permiso.PEDIDO_VER_TODOS.name())
                        .requestMatchers(org.springframework.http.HttpMethod.PATCH, "/api/v1/orders/*/revision").hasAuthority(Role.Permiso.PEDIDO_APROBAR.name())
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/orders/**").hasAuthority(Role.Permiso.PEDIDO_VER.name())
                        .requestMatchers("/api/v1/orders/**").hasAuthority(Role.Permiso.PEDIDO_CREAR.name())
                        .requestMatchers("/api/v1/sedes/**").hasAuthority(Role.Permiso.SEDE_GESTIONAR.name())
                        .requestMatchers("/api/v1/direcciones/**").hasAuthority(Role.Permiso.PEDIDO_CREAR.name())
                        .requestMatchers("/api/v1/metodo-pago/**").hasAuthority(Role.Permiso.METODO_PAGO_GESTIONAR.name())
                        .requestMatchers("/api/v1/admin/roles/**", "/api/v1/admin/permisos/**",
                                "/api/v1/admin/users/*/permisos", "/api/v1/admin/users/*/permisos/*", "/api/v1/admin/users/*/roles").hasAuthority(Role.Permiso.PERMISOS_GESTIONAR.name())
                        .requestMatchers("/api/v1/admin/**", "/api/v1/users/**").hasAuthority(Role.Permiso.USUARIO_LISTAR.name())
                        .requestMatchers("/api/v1/manager/**").hasAuthority(Role.MANAGER.name())
                        .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/v1/mp/webhook").permitAll() // Mercado Pago; el pago se re-consulta a MP
                        .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/v1/chat").permitAll() // chat de stock: solo lee productos
                        .anyRequest().authenticated())
                .sessionManagement(manager ->
                        manager.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return httpSecurity.build();
    }

    //ENCRIPTACION DE CONTRASEÑA
    @Bean
    public PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder();
    }

    //VERIFICA LAS CREDENCIALES DEL USUARIO
    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider(userService.userDetailsService());
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    //CAPTURA LAS CREDENCIALES DEL USUARIO
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(){
        CorsConfiguration corsConfiguration = new CorsConfiguration();
        List<String> origenes = new java.util.ArrayList<>(List.of(frontUrl.replaceAll("/+$", ""))); // el Origin nunca lleva "/" final
        corsExtra.stream().map(String::trim).filter(o -> !o.isEmpty()).forEach(origenes::add);
        corsConfiguration.setAllowedOriginPatterns(origenes);
        corsConfiguration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE","OPTIONS","PATCH"));
        corsConfiguration.setAllowedHeaders(List.of("*"));
        corsConfiguration.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", corsConfiguration);
        return source;
    }

}
