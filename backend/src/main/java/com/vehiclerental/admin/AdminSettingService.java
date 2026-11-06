package com.vehiclerental.admin;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.payment.PaymentService;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Cài đặt hệ thống lưu ở bảng app_settings. Hiện có: tỉ lệ hoa hồng (%). */
@Service
public class AdminSettingService {

    private static final String COMMISSION = "commission_percent";

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public AdminSettingService(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    /** Khi khởi động, nạp hoa hồng đã lưu vào PaymentService. */
    @EventListener(ApplicationReadyEvent.class)
    public void load() {
        try {
            PaymentService.setCommissionRate(commissionPercent().movePointLeft(2));
        } catch (Exception ignored) {
            // giữ mặc định 10%
        }
    }

    public BigDecimal commissionPercent() {
        var rows = jdbc.queryForList("select value from app_settings where key = ?", String.class, COMMISSION);
        return rows.isEmpty() ? new BigDecimal("10") : new BigDecimal(rows.get(0));
    }

    public Map<String, Object> get() {
        return Map.of("commissionPercent", commissionPercent());
    }

    public Map<String, Object> setCommission(BigDecimal percent) {
        if (percent == null || percent.signum() < 0 || percent.compareTo(new BigDecimal("50")) > 0) {
            throw AppException.badRequest("Hoa hồng phải từ 0 đến 50 (%)");
        }
        BigDecimal p = percent.stripTrailingZeros();
        if (p.scale() < 0) p = p.setScale(0);
        BigDecimal old = commissionPercent();
        jdbc.update("insert into app_settings (key, value) values (?, ?) on conflict (key) do update set value = excluded.value", COMMISSION, p.toPlainString());
        PaymentService.setCommissionRate(p.movePointLeft(2));
        audit.log("SETTING_CHANGE", "setting", null, Map.of(COMMISSION, old.toPlainString()), Map.of(COMMISSION, p.toPlainString()));
        return get();
    }
}
