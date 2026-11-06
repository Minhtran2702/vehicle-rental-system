package com.vehiclerental.admin;

import com.vehiclerental.admin.AdminUserService.UserRow;
import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.PageResponse;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** CV63: quản lý người dùng. GET /api/admin/users?q=&role=&status=&page=&size= ; PUT /api/admin/users/{id}/status {"status":"LOCKED"} */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private final AdminUserService service;

    public AdminUserController(AdminUserService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<UserRow>> list(@RequestParam(required = false) String q,
                                                   @RequestParam(required = false) String role,
                                                   @RequestParam(required = false) String status,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.list(q, role, status, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<AdminUserService.UserDetail> detail(@PathVariable UUID id) {
        return ApiResponse.ok(service.detail(id));
    }

    @PutMapping("/{id}/status")
    public ApiResponse<UserRow> setStatus(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        return ApiResponse.ok(service.setStatus(id, body.get("status"), body.get("reason")));
    }
}
