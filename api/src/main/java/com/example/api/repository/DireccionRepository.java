package com.example.api.repository;

import com.example.api.entity.Direccion;
import com.example.api.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DireccionRepository extends JpaRepository<Direccion, Long> {
    List<Direccion> findByUsuarioOrderByIdDesc(Usuario usuario);
    Direccion findByIdAndUsuario(Long id, Usuario usuario);
}
