package com.vehiclerental.repository;

import com.vehiclerental.entity.Payment;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    List<Payment> findByBookingIdOrderByCreatedAtDesc(UUID bookingId);

    boolean existsByBookingIdAndStatus(UUID bookingId, String status);

    @Query("select p from Payment p where p.bookingId in :bookingIds order by p.createdAt desc")
    List<Payment> findByBookingIds(@Param("bookingIds") Collection<UUID> bookingIds);
}
