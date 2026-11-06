package com.vehiclerental.admin;

import com.vehiclerental.common.ApiResponse;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** GET /api/admin/settings ; PUT /api/admin/settings {"commissionPercent":10} */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/settings")
public class AdminSettingController {

    private final AdminSettingService service;

    public AdminSettingController(AdminSettingService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> get() {
        return ApiResponse.ok(service.get());
    }

    @PutMapping
    public ApiResponse<Map<String, Object>> update(@RequestBody Map<String, Object> body) {
        Object v = body.get("commissionPercent");
        BigDecimal p;
        try { p = v == null ? null : new BigDecimal(v.toString()); } catch (NumberFormatException e) { p = null; }
        return ApiResponse.ok("Đã lưu cài đặt", service.setCommission(p));
    }
}
