package com.vehiclerental.repository;

import com.vehiclerental.entity.Booking;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    List<Booking> findByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    org.springframework.data.domain.Page<Booking> findByStatus(String status, org.springframework.data.domain.Pageable pageable);

    /** Admin: lọc theo trạng thái ('' = tất cả) và tìm theo tên khách hoặc tên xe. q đã là dạng %từ khoá% viết thường. */
    @Query("select b from Booking b where (:status = '' or b.status = :status) and ("
            + "exists (select 1 from User u where u.id = b.customerId and lower(u.fullName) like :q) "
            + "or exists (select 1 from Vehicle v where v.id = b.vehicleId and (lower(v.model) like :q or lower(v.brand.name) like :q "
            + "or lower(concat(v.brand.name, ' ', v.model)) like :q)))")
    org.springframework.data.domain.Page<Booking> adminSearch(@Param("status") String status, @Param("q") String q, org.springframework.data.domain.Pageable pageable);

    List<Booking> findByCustomerIdAndStatusOrderByReturnDatetimeDesc(UUID customerId, String status);

    /** Đơn đang trong trạng thái `status` mà giờ trả xe đã tới (dùng để tự hoàn thành đơn). */
    List<Booking> findByStatusAndReturnDatetimeLessThanEqual(String status, LocalDateTime time);

    /** Đơn đang ở trạng thái `status` được tạo trước thời điểm `time` (dùng để tự huỷ đơn quá hạn thanh toán). */
    List<Booking> findByStatusAndCreatedAtBefore(String status, LocalDateTime time);

    /** Đơn của các xe do một chủ xe sở hữu (dùng cho việc chấp nhận / từ chối ở CV61). */
    @Query("select b from Booking b where b.vehicleId in (select v.id from Vehicle v where v.ownerId = :ownerId) order by b.createdAt desc")
    List<Booking> findByOwner(@Param("ownerId") UUID ownerId);

    /** Xe đã từng có đơn (dùng để chặn xoá xe có lịch sử thuê). */
    boolean existsByVehicleId(UUID vehicleId);

    boolean existsByVehicleIdAndStatusAndIdNot(UUID vehicleId, String status, UUID id);

    /** Có đơn nào đang giữ xe trong khoảng [from, to) không (hai khoảng giao nhau). */
    @Query("select count(b) > 0 from Booking b where b.vehicleId = :vehicleId and b.status in :statuses "
            + "and b.pickupDatetime < :to and b.returnDatetime > :from")
    boolean existsOverlap(@Param("vehicleId") UUID vehicleId, @Param("statuses") Collection<String> statuses,
                          @Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    /** Các đơn giữ xe từ thời điểm `from` trở đi, để hiển thị lịch bận. */
    @Query("select b from Booking b where b.vehicleId = :vehicleId and b.status in :statuses and b.returnDatetime > :from order by b.pickupDatetime")
    List<Booking> findBusy(@Param("vehicleId") UUID vehicleId, @Param("statuses") Collection<String> statuses,
                           @Param("from") LocalDateTime from);
}
