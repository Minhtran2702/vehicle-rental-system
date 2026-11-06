package com.vehiclerental.admin;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.report.ReportService;
import com.vehiclerental.report.ReportService.ReportRow;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** GET /api/admin/reports?status=PENDING&page=&size= ; PUT /api/admin/reports/{id} {"action":"HIDE_VEHICLE|RESOLVE|DISMISS","note":"..."} */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/reports")
public class AdminReportController {

    private final ReportService service;

    public AdminReportController(ReportService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<ReportRow>> list(@RequestParam(required = false) String status,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.list(status, page, size));
    }

    @PutMapping("/{id}")
    public ApiResponse<ReportRow> handle(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        return ApiResponse.ok(service.handle(id, body.get("action"), body.get("note")));
    }
}
