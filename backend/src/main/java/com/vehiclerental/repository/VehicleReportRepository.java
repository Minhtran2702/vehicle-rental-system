package com.vehiclerental.repository;

import com.vehiclerental.entity.VehicleReport;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VehicleReportRepository extends JpaRepository<VehicleReport, UUID> {
    boolean existsByVehicleIdAndReporterIdAndStatus(UUID vehicleId, UUID reporterId, String status);

    Page<VehicleReport> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);

    Page<VehicleReport> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
