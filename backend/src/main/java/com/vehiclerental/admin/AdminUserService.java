package com.vehiclerental.admin;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.auth.MailService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.User;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.ReviewRepository;
import com.vehiclerental.repository.UserProfileRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** CV63: admin xem danh sách người dùng, tìm kiếm, lọc, khoá / mở khoá tài khoản. */
@Service
public class AdminUserService {

    public record UserRow(UUID id, String fullName, String email, String phone, String role, String status,
                          boolean emailVerified, LocalDateTime createdAt) {}

    public record OwnedVehicle(UUID id, String name, String licensePlate, String status) {}

    public record UserDetail(UUID id, String fullName, String email, String phone, String role, String status, boolean emailVerified,
                             LocalDateTime createdAt, String avatarUrl, java.time.LocalDate dateOfBirth, String gender, String bio,
                             String idCardNumber, String driverLicenseNumber,
                             int rentedBookings, int ownerBookings, int reviewsWritten, List<OwnedVehicle> vehicles, String lockReason) {}

    private final UserRepository users;
    private final AuditService audit;
    private final UserProfileRepository profiles;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final ReviewRepository reviews;
    private final MailService mail;

    public AdminUserService(UserRepository users, AuditService audit, UserProfileRepository profiles, BookingRepository bookings,
                            VehicleRepository vehicles, ReviewRepository reviews, MailService mail) {
        this.users = users;
        this.audit = audit;
        this.profiles = profiles;
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.reviews = reviews;
        this.mail = mail;
    }

    /** Hồ sơ cá nhân của một người dùng + số liệu hoạt động, để admin xem. */
    @Transactional(readOnly = true)
    public UserDetail detail(UUID id) {
        User u = users.findById(id).orElseThrow(() -> AppException.notFound("User not found"));
        var p = profiles.findByUserId(id).orElse(null);
        var owned = vehicles.findByOwnerIdOrderByCreatedAtDesc(id).stream()
                .map(v -> new OwnedVehicle(v.getId(), v.getBrand().getName() + " " + v.getModel(), v.getLicensePlate(), v.getStatus())).toList();
        return new UserDetail(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getRole().getName(), u.getStatus(), u.isEmailVerified(),
                u.getCreatedAt(), p == null ? null : p.getAvatarUrl(), p == null ? null : p.getDateOfBirth(), p == null ? null : p.getGender(),
                p == null ? null : p.getBio(), p == null ? null : p.getIdCardNumber(), p == null ? null : p.getDriverLicenseNumber(),
                bookings.findByCustomerIdOrderByCreatedAtDesc(id).size(), bookings.findByOwner(id).size(),
                reviews.findByCustomerIdOrderByCreatedAtDesc(id).size(), owned, u.getLockReason());
    }

    /** q: tên, email hoặc số điện thoại chứa chuỗi này. role: CUSTOMER | ADMIN. status: ACTIVE | LOCKED. */
    @Transactional(readOnly = true)
    public PageResponse<UserRow> list(String q, String role, String status, int page, int size) {
        Specification<User> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                ps.add(cb.or(cb.like(cb.lower(root.get("fullName")), like), cb.like(cb.lower(root.get("email")), like),
                        cb.like(cb.lower(cb.coalesce(root.<String>get("phone"), "")), like)));
            }
            if (role != null && !role.isBlank()) ps.add(cb.equal(root.get("role").get("name"), role.trim().toUpperCase()));
            if (status != null && !status.isBlank()) ps.add(cb.equal(root.get("status"), status.trim().toUpperCase()));
            return cb.and(ps.toArray(new Predicate[0]));
        };
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.of(users.findAll(spec, pageable).map(AdminUserService::toRow));
    }

    /** Đổi trạng thái: LOCKED (không đăng nhập được) hoặc ACTIVE. Không được tự khoá mình hay khoá admin khác. */
    @Transactional
    public UserRow setStatus(UUID id, String status, String reason) {
        String s = status == null ? "" : status.trim().toUpperCase();
        if (!s.equals("ACTIVE") && !s.equals("LOCKED")) throw AppException.badRequest("Status must be ACTIVE or LOCKED");
        User u = users.findById(id).orElseThrow(() -> AppException.notFound("User not found"));
        if (u.getId().equals(SecurityUtils.current().id())) throw AppException.badRequest("You cannot lock your own account");
        if (s.equals("LOCKED") && "ADMIN".equals(u.getRole().getName())) throw AppException.badRequest("Admin accounts cannot be locked");
        String why = reason == null ? "" : reason.trim();
        if (s.equals("LOCKED") && why.isEmpty()) throw AppException.badRequest("Please enter a reason for locking the account");
        if (why.length() > 300) throw AppException.badRequest("Reason is limited to 300 characters");
        String old = u.getStatus();
        u.setStatus(s);
        u.setLockReason(s.equals("LOCKED") ? why : null);
        u.setUpdatedAt(LocalDateTime.now());
        users.save(u);
        audit.log("USER_STATUS_CHANGE", "user", u.getId(), Map.of("status", old), Map.of("status", s, "reason", why));
        if (s.equals("LOCKED") && !"LOCKED".equals(old)) {
            // Gửi lý do khoá về email của tài khoản (luồng riêng, lỗi gửi mail không làm hỏng việc khoá)
            final String to = u.getEmail(), name = u.getFullName();
            java.util.concurrent.CompletableFuture.runAsync(() -> mail.sendAccountLocked(to, name, why));
        }
        return toRow(u);
    }

    private static UserRow toRow(User u) {
        return new UserRow(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getRole().getName(), u.getStatus(),
                u.isEmailVerified(), u.getCreatedAt());
    }
}
