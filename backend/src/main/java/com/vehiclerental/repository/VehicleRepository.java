package com.vehiclerental.repository;

import com.vehiclerental.entity.Vehicle;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID>,
        org.springframework.data.jpa.repository.JpaSpecificationExecutor<Vehicle> {
    /** Khoá dòng xe khi tạo đơn để hai người không đặt trùng cùng lúc. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select v from Vehicle v where v.id = :id")
    java.util.Optional<Vehicle> lockById(@org.springframework.data.repository.query.Param("id") UUID id);

    List<Vehicle> findByOwnerIdOrderByCreatedAtDesc(UUID ownerId);

    boolean existsByLicensePlateIgnoreCase(String licensePlate);

    boolean existsByLicensePlateIgnoreCaseAndIdNot(String licensePlate, UUID id);

    /** Admin: lọc theo trạng thái ('' = tất cả), tìm theo tên xe, hãng, biển số hoặc tên chủ xe. q dạng %từ khoá% viết thường. */
    @org.springframework.data.jpa.repository.Query("select v from Vehicle v where (:status = '' or v.status = :status) and ("
            + "lower(v.model) like :q or lower(v.brand.name) like :q or lower(concat(v.brand.name, ' ', v.model)) like :q "
            + "or lower(v.licensePlate) like :q "
            + "or exists (select 1 from User u where u.id = v.ownerId and lower(u.fullName) like :q))")
    org.springframework.data.domain.Page<Vehicle> adminSearch(@org.springframework.data.repository.query.Param("status") String status,
            @org.springframework.data.repository.query.Param("q") String q, org.springframework.data.domain.Pageable pageable);
}
