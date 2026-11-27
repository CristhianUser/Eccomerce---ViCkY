package com.example.api.repository;

import com.example.api.entity.DetalleVenta;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DetalleVentaRepository extends JpaRepository<DetalleVenta, Long>{
    boolean existsByVarianteProductoTipoProductoId(Long idProducto);
    boolean existsByVarianteProductoCodigoVariante(String codigoVariante);
}
