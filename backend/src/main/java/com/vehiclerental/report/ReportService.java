package com.vehiclerental.report;

import com.vehiclerental.admin.AdminVehicleService;
import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.entity.VehicleReport;
import com.vehiclerental.repository.NotificationRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleReportRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Người dùng báo cáo xe vi phạm; admin xử lý (ẩn xe / đã xử lý / bỏ qua). */
@Service
public class ReportService {

    public static final Set<String> REASONS = Set.of("FAKE_INFO", "SCAM", "UNSAFE", "WRONG_PRICE", "OTHER");

    public record ReportRow(UUID id, UUID vehicleId, String vehicleName, String vehicleStatus, String ownerName,
                            String reporterName, String reporterEmail, String reason, String description, String status,
                            String adminNote, LocalDateTime createdAt, LocalDateTime handledAt) {}

    private final VehicleReportRepository reports;
    private final VehicleRepository vehicles;
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final AdminVehicleService adminVehicles;
    private final AuditService audit;

    public ReportService(VehicleReportRepository reports, VehicleRepository vehicles, UserRepository users,
                         NotificationRepository notifications, AdminVehicleService adminVehicles, AuditService audit) {
        this.reports = reports;
        this.vehicles = vehicles;
        this.users = users;
        this.notifications = notifications;
        this.adminVehicles = adminVehicles;
        this.audit = audit;
    }

    /** Người dùng gửi báo cáo. Không báo cáo xe của chính mình; mỗi người chỉ có 1 báo cáo đang chờ cho mỗi xe. */
    @Transactional
    public void create(UUID vehicleId, String reason, String description) {
        UUID me = SecurityUtils.current().id();
        String r = reason == null ? "" : reason.trim().toUpperCase();
        if (!REASONS.contains(r)) throw AppException.badRequest("Vui lòng chọn lý do báo cáo");
        String d = description == null ? null : description.trim();
        if (d != null && d.length() > 1000) throw AppException.badRequest("Mô tả tối đa 1000 ký tự");
        if ("OTHER".equals(r) && (d == null || d.length() < 10)) throw AppException.badRequest("Vui lòng mô tả rõ hơn (tối thiểu 10 ký tự)");
        Vehicle v = vehicles.findById(vehicleId).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        if (v.getOwnerId().equals(me)) throw AppException.badRequest("Bạn không thể báo cáo xe của chính mình");
        if (reports.existsByVehicleIdAndReporterIdAndStatus(vehicleId, me, "PENDING")) {
            throw AppException.conflict("Bạn đã báo cáo xe này, vui lòng chờ quản trị viên xử lý");
        }
        VehicleReport vr = new VehicleReport();
        vr.setVehicleId(vehicleId);
        vr.setReporterId(me);
        vr.setReason(r);
        vr.setDescription(d == null || d.isEmpty() ? null : d);
        reports.save(vr);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReportRow> list(String status, int page, int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        String s = status == null ? "" : status.trim().toUpperCase();
        var result = s.isEmpty() ? reports.findAllByOrderByCreatedAtDesc(pageable) : reports.findByStatusOrderByCreatedAtDesc(s, pageable);
        return PageResponse.of(result.map(this::toRow));
    }

    /** action: HIDE_VEHICLE (ẩn xe + đánh dấu đã xử lý, cần ghi lý do) | RESOLVE (đã xử lý) | DISMISS (báo cáo không đúng, bỏ qua). */
    @Transactional
    public ReportRow handle(UUID id, String action, String note) {
        VehicleReport vr = reports.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy báo cáo"));
        if (!"PENDING".equals(vr.getStatus())) throw AppException.badRequest("Báo cáo này đã được xử lý");
        String a = action == null ? "" : action.trim().toUpperCase();
        String n = note == null ? "" : note.trim();
        if (n.length() > 500) throw AppException.badRequest("Ghi chú tối đa 500 ký tự");
        String outcome;
        switch (a) {
            case "HIDE_VEHICLE" -> {
                if (n.isEmpty()) throw AppException.badRequest("Vui lòng nhập lý do ẩn xe");
                adminVehicles.setStatus(vr.getVehicleId(), "HIDDEN", n);
                vr.setStatus("RESOLVED");
                outcome = "Xe đã bị ẩn";
            }
            case "RESOLVE" -> { vr.setStatus("RESOLVED"); outcome = "Đã được xử lý"; }
            case "DISMISS" -> { vr.setStatus("DISMISSED"); outcome = "Đã được xem xét, chưa phát hiện vi phạm"; }
            default -> throw AppException.badRequest("Hành động không hợp lệ");
        }
        vr.setAdminNote(n.isEmpty() ? null : n);
        vr.setHandledAt(LocalDateTime.now());
        reports.save(vr);
        audit.log("VEHICLE_REPORT_" + a, "vehicle_report", vr.getId(), null, Map.of("vehicleId", vr.getVehicleId().toString()));
        Vehicle v = vehicles.findById(vr.getVehicleId()).orElse(null);
        Notification nt = new Notification();
        nt.setUserId(vr.getReporterId());
        nt.setTitle("Báo cáo của bạn đã được xử lý");
        nt.setMessage("Báo cáo về xe " + (v == null ? "" : v.getBrand().getName() + " " + v.getModel()) + ": " + outcome + ". Cảm ơn bạn đã góp phần giữ nền tảng an toàn.");
        nt.setType("SYSTEM");
        notifications.save(nt);
        return toRow(vr);
    }

    private ReportRow toRow(VehicleReport r) {
        Vehicle v = vehicles.findById(r.getVehicleId()).orElse(null);
        String owner = v == null ? null : users.findById(v.getOwnerId()).map(u -> u.getFullName()).orElse(null);
        var reporter = users.findById(r.getReporterId()).orElse(null);
        return new ReportRow(r.getId(), r.getVehicleId(), v == null ? "(xe đã bị xoá)" : v.getBrand().getName() + " " + v.getModel(),
                v == null ? null : v.getStatus(), owner, reporter == null ? null : reporter.getFullName(),
                reporter == null ? null : reporter.getEmail(), r.getReason(), r.getDescription(), r.getStatus(), r.getAdminNote(),
                r.getCreatedAt(), r.getHandledAt());
    }
}
