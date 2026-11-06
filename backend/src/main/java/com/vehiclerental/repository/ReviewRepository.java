package com.vehiclerental.repository;

import com.vehiclerental.entity.Review;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    List<Review> findByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    List<Review> findByVehicleIdAndHiddenFalseOrderByCreatedAtDesc(UUID vehicleId);

    Optional<Review> findByBookingId(UUID bookingId);

    boolean existsByBookingId(UUID bookingId);

    @org.springframework.data.jpa.repository.Query("select count(r), coalesce(avg(r.rating), 0) from Review r where r.vehicleId = :vehicleId and r.hidden = false")
    java.util.List<Object[]> statsOf(@org.springframework.data.repository.query.Param("vehicleId") UUID vehicleId);

    /** Admin: lọc theo số sao (0 = tất cả), ẩn/hiện (-1 tất cả, 0 đang hiện, 1 đã ẩn) và tìm theo tên khách, tên xe, nội dung. q dạng %từ khoá% viết thường. */
    @org.springframework.data.jpa.repository.Query("select r from Review r where (:rating = 0 or r.rating = :rating) "
            + "and (:h = -1 or (:h = 1 and r.hidden = true) or (:h = 0 and r.hidden = false)) and ("
            + "lower(coalesce(r.comment, '')) like :q "
            + "or exists (select 1 from User u where u.id = r.customerId and lower(u.fullName) like :q) "
            + "or exists (select 1 from Vehicle v where v.id = r.vehicleId and (lower(v.model) like :q or lower(v.brand.name) like :q "
            + "or lower(concat(v.brand.name, ' ', v.model)) like :q)))")
    org.springframework.data.domain.Page<Review> adminSearch(@org.springframework.data.repository.query.Param("rating") int rating,
            @org.springframework.data.repository.query.Param("h") int h, @org.springframework.data.repository.query.Param("q") String q,
            org.springframework.data.domain.Pageable pageable);
}
