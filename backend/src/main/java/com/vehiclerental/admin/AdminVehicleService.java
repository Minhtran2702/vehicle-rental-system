package com.vehiclerental.admin;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.entity.VehicleImage;
import com.vehiclerental.repository.NotificationRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleImageRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Admin xem toàn bộ xe, ẩn xe vi phạm (HIDDEN) hoặc cho hiện lại (ACTIVE). */
@Service
public class AdminVehicleService {

    public record VehicleRow(UUID id, String name, String licensePlate, String ownerName, BigDecimal pricePerDay, String status,
                             BigDecimal averageRating, Integer totalReviews, String imageUrl, LocalDateTime createdAt, String rentalState) {}

    private final VehicleRepository vehicles;
    private final VehicleImageRepository images;
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final AuditService audit;
    private final com.vehiclerental.repository.BookingRepository bookings;

    public AdminVehicleService(VehicleRepository vehicles, VehicleImageRepository images, UserRepository users,
                               NotificationRepository notifications, AuditService audit, com.vehiclerental.repository.BookingRepository bookings) {
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.images = images;
        this.users = users;
        this.notifications = notifications;
        this.audit = audit;
    }

    /** Nhóm sao của một xe: 0 = chưa có đánh giá, 1..5 = phần nguyên của điểm trung bình (4.8 thuộc nhóm 4 sao, chỉ đúng 5.0 mới là 5 sao). */
    private static int bucket(Vehicle v) {
        if (v.getTotalReviews() == null || v.getTotalReviews() == 0 || v.getAverageRating() == null) return 0;
        return Math.min(5, Math.max(1, (int) Math.floor(v.getAverageRating().doubleValue())));
    }

    /**
     * stars = danh sách nhóm sao cách nhau bởi dấu phẩy, ví dụ "1,2,3" hoặc "0,5" (0 = chưa có đánh giá).
     * sort = rating_asc | rating_desc: xếp theo điểm sao (chỉ xe đã có đánh giá nếu không chọn nhóm 0).
     */
    @Transactional(readOnly = true)
    public PageResponse<VehicleRow> list(String q, String status, String sort, String stars, int page, int size) {
        Sort order = Sort.by(Sort.Direction.DESC, "createdAt");
        if ("rating_asc".equals(sort)) order = Sort.by(Sort.Direction.ASC, "averageRating").and(Sort.by(Sort.Direction.DESC, "totalReviews"));
        else if ("rating_desc".equals(sort)) order = Sort.by(Sort.Direction.DESC, "averageRating").and(Sort.by(Sort.Direction.DESC, "totalReviews"));
        String st = status == null ? "" : status.trim().toUpperCase();
        Map<UUID, String> states = rentalStates();
        String like = "%" + (q == null ? "" : q.trim().toLowerCase()) + "%";
        java.util.Set<Integer> want = new java.util.HashSet<>();
        if (stars != null) for (String p : stars.split(",")) {
            try { int n = Integer.parseInt(p.trim()); if (n >= 0 && n <= 5) want.add(n); } catch (NumberFormatException ignored) { }
        }
        boolean byRating = sort != null && sort.startsWith("rating_");
        int pg = Math.max(page, 0), sz = Math.min(Math.max(size, 1), 100);
        if (want.isEmpty() && !byRating) {
            return PageResponse.of(vehicles.adminSearch(st, like, PageRequest.of(pg, sz, order)).map(v -> toRow(v, states)));
        }
        // lọc theo sao: số xe ở quy mô đồ án nên lọc trong bộ nhớ rồi tự cắt trang
        var hit = vehicles.adminSearch(st, like, PageRequest.of(0, Integer.MAX_VALUE, order)).getContent().stream()
                .filter(v -> want.isEmpty() ? bucket(v) >= 1 : want.contains(bucket(v))).toList();
        int from = Math.min(pg * sz, hit.size());
        int to = Math.min(from + sz, hit.size());
        return PageResponse.of(new org.springframework.data.domain.PageImpl<>(hit.subList(from, to), PageRequest.of(pg, sz), hit.size()).map(v -> toRow(v, states)));
    }

    /** Số xe ở mỗi nhóm sao (khoá "0".."5") để hiện trên bộ lọc. */
    @Transactional(readOnly = true)
    public Map<String, Long> ratingSummary() {
        Map<String, Long> m = new java.util.LinkedHashMap<>();
        for (int i = 5; i >= 0; i--) m.put(String.valueOf(i), 0L);
        for (Vehicle v : vehicles.findAll()) m.merge(String.valueOf(bucket(v)), 1L, Long::sum);
        return m;
    }

    /** Chỉ cho HIDDEN (ẩn) hoặc ACTIVE (hiện lại). Báo cho chủ xe biết. */
    @Transactional
    public VehicleRow setStatus(UUID id, String status, String reason) {
        String s = status == null ? "" : status.trim().toUpperCase();
        if (!s.equals("ACTIVE") && !s.equals("HIDDEN")) throw AppException.badRequest("Status must be ACTIVE or HIDDEN");
        String why = reason == null ? "" : reason.trim();
        if (s.equals("HIDDEN") && why.isEmpty()) throw AppException.badRequest("Please enter a reason for hiding the vehicle");
        if (why.length() > 300) throw AppException.badRequest("Reason is limited to 300 characters");
        Vehicle v = vehicles.findById(id).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        if (s.equals("ACTIVE") && images.countByVehicleId(id) == 0) throw AppException.badRequest("This vehicle has no photos yet, so it cannot be shown again");
        String old = v.getStatus();
        if (!old.equals(s)) {
            v.setStatus(s);
            vehicles.save(v);
            audit.log("VEHICLE_STATUS_CHANGE", "vehicle", id, Map.of("status", old), Map.of("status", s, "reason", why));
            Notification n = new Notification();
            n.setUserId(v.getOwnerId());
            n.setTitle(s.equals("HIDDEN") ? "Your vehicle has been hidden" : "Your vehicle is visible again");
            n.setMessage("Xe " + v.getBrand().getName() + " " + v.getModel() + (s.equals("HIDDEN") ? " has been hidden from the rental listings by an administrator. Reason: " + why : " is visible again in the rental listings."));
            n.setType("SYSTEM");
            notifications.save(n);
        }
        return toRow(v, rentalStates());
    }

    /**
     * Tình trạng thuê của từng xe: RENTED = đang trong hợp đồng (chủ xe đã giao xe, hoặc đã tới giờ nhận mà chưa trả),
     * BOOKED = đã có đơn thanh toán sắp tới, còn lại là FREE.
     */
    private Map<UUID, String> rentalStates() {
        Map<UUID, String> m = new java.util.HashMap<>();
        LocalDateTime now = LocalDateTime.now();
        for (var b : bookings.findAll()) {
            boolean confirmed = "CONFIRMED".equals(b.getStatus());
            if ("IN_PROGRESS".equals(b.getStatus()) || (confirmed && !b.getPickupDatetime().isAfter(now) && b.getReturnDatetime().isAfter(now))) {
                m.put(b.getVehicleId(), "RENTED");
            } else if (confirmed && b.getPickupDatetime().isAfter(now)) {
                m.putIfAbsent(b.getVehicleId(), "BOOKED");
            }
        }
        return m;
    }

    private VehicleRow toRow(Vehicle v, Map<UUID, String> states) {
        List<VehicleImage> imgs = images.findByVehicleIdOrderByDisplayOrderAscIdAsc(v.getId());
        String img = imgs.stream().filter(VehicleImage::isPrimaryImage).findFirst().or(() -> imgs.stream().findFirst()).map(VehicleImage::getImageUrl).orElse(null);
        String owner = users.findById(v.getOwnerId()).map(u -> u.getFullName()).orElse(null);
        return new VehicleRow(v.getId(), v.getBrand().getName() + " " + v.getModel(), v.getLicensePlate(), owner, v.getPricePerDay(),
                v.getStatus(), v.getAverageRating(), v.getTotalReviews(), img, v.getCreatedAt(), states.getOrDefault(v.getId(), "FREE"));
    }
}
