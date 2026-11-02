package com.vehiclerental.repository;

import com.vehiclerental.entity.PaymentMethod;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentMethodRepository extends JpaRepository<PaymentMethod, Long> {
    List<PaymentMethod> findByActiveTrueOrderByIdAsc();

    Optional<PaymentMethod> findByCodeIgnoreCase(String code);
}
