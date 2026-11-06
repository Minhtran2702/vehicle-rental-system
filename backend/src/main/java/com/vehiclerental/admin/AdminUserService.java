package com.vehiclerental.admin;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.User;
import com.vehiclerental.repository.UserRepository;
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

    private final UserRepository users;
    private final AuditService audit;

    public AdminUserService(UserRepository users, AuditService audit) {
        this.users = users;
        this.audit = audit;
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
    public UserRow setStatus(UUID id, String status) {
        String s = status == null ? "" : status.trim().toUpperCase();
        if (!s.equals("ACTIVE") && !s.equals("LOCKED")) throw AppException.badRequest("Trạng thái chỉ có thể là ACTIVE hoặc LOCKED");
        User u = users.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy người dùng"));
        if (u.getId().equals(SecurityUtils.current().id())) throw AppException.badRequest("Bạn không thể tự khoá tài khoản của mình");
        if (s.equals("LOCKED") && "ADMIN".equals(u.getRole().getName())) throw AppException.badRequest("Không thể khoá tài khoản admin");
        String old = u.getStatus();
        u.setStatus(s);
        u.setUpdatedAt(LocalDateTime.now());
        users.save(u);
        audit.log("USER_STATUS_CHANGE", "user", u.getId(), Map.of("status", old), Map.of("status", s));
        return toRow(u);
    }

    private static UserRow toRow(User u) {
        return new UserRow(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getRole().getName(), u.getStatus(),
                u.isEmailVerified(), u.getCreatedAt());
    }
}
