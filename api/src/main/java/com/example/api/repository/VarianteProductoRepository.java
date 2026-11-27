package com.example.api.repository;

import com.example.api.entity.VarianteProducto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VarianteProductoRepository extends JpaRepository<VarianteProducto, Long> {
    List<VarianteProducto> findByCodigoVarianteContainingIgnoreCase(String idProducto);
    List<VarianteProducto> findByTipoProductoId(Long idProductoPadre);
    List<VarianteProducto> findByTipoProductoCodigoProducto(String codigoProductoBase);
    VarianteProducto findByCodigoVariante(String codigoVariante);
    // Bloquea la fila mientras se descuenta stock (dos compras simultáneas no venden la misma unidad)
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select v from VarianteProducto v where v.codigoVariante = :codigo")
    VarianteProducto findForUpdate(@org.springframework.data.repository.query.Param("codigo") String codigo);
    void deleteByCodigoVariante(String codigoVariante);
}
