package com.vehiclerental.admin;

import com.vehiclerental.admin.AdminNotificationService.Broadcast;
import com.vehiclerental.common.ApiResponse;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** POST /api/admin/notifications {"title","message"} gửi cho mọi người dùng; GET xem lịch sử đã gửi. */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/notifications")
public class AdminNotificationController {

    private final AdminNotificationService service;

    public AdminNotificationController(AdminNotificationService service) {
        this.service = service;
    }

    @PostMapping
    public ApiResponse<Broadcast> send(@RequestBody Map<String, String> body) {
        return ApiResponse.ok("Notification sent", service.send(body.get("title"), body.get("message")));
    }

    @GetMapping
    public ApiResponse<List<Broadcast>> history() {
        return ApiResponse.ok(service.history());
    }
}
