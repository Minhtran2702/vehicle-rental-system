package com.vehiclerental.report;

import com.vehiclerental.common.ApiResponse;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** POST /api/vehicles/{id}/reports  {"reason":"SCAM","description":"..."}  (cần đăng nhập) */
@RestController
@RequestMapping("/api/vehicles/{id}/reports")
public class ReportController {

    private final ReportService service;

    public ReportController(ReportService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Void> create(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        service.create(id, body.get("reason"), body.get("description"));
        return ApiResponse.ok("Đã gửi báo cáo, cảm ơn bạn", null);
    }
}
