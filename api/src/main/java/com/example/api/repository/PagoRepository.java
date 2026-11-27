package com.example.api.repository;

import com.example.api.entity.Pago;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PagoRepository extends JpaRepository<Pago, Long> {
    boolean existsByMetodoId(Long idMetodo);
}
