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
                             BigDecimal averageRating, Integer totalReviews, String imageUrl, LocalDateTime createdAt) {}

    private final VehicleRepository vehicles;
    private final VehicleImageRepository images;
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final AuditService audit;

    public AdminVehicleService(VehicleRepository vehicles, VehicleImageRepository images, UserRepository users,
                               NotificationRepository notifications, AuditService audit) {
        this.vehicles = vehicles;
        this.images = images;
        this.users = users;
        this.notifications = notifications;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public PageResponse<VehicleRow> list(String q, String status, int page, int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.of(vehicles.adminSearch(status == null ? "" : status.trim().toUpperCase(),
                "%" + (q == null ? "" : q.trim().toLowerCase()) + "%", pageable).map(this::toRow));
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
        return toRow(v);
    }

    private VehicleRow toRow(Vehicle v) {
        List<VehicleImage> imgs = images.findByVehicleIdOrderByDisplayOrderAscIdAsc(v.getId());
        String img = imgs.stream().filter(VehicleImage::isPrimaryImage).findFirst().or(() -> imgs.stream().findFirst()).map(VehicleImage::getImageUrl).orElse(null);
        String owner = users.findById(v.getOwnerId()).map(u -> u.getFullName()).orElse(null);
        return new VehicleRow(v.getId(), v.getBrand().getName() + " " + v.getModel(), v.getLicensePlate(), owner, v.getPricePerDay(),
                v.getStatus(), v.getAverageRating(), v.getTotalReviews(), img, v.getCreatedAt());
    }
}
