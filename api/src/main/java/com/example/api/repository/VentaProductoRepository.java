package com.example.api.repository;

import com.example.api.entity.VentaProducto;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VentaProductoRepository extends JpaRepository<VentaProducto, String> {
    java.util.List<VentaProducto> findByUsuarioEmailOrderByFechaCreacionDesc(String email);

    // shortcut: sin paginar; paginar cuando pasen de unos miles de pedidos
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "usuario")
    java.util.List<VentaProducto> findAllByOrderByFechaCreacionDesc();
}
