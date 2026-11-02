package com.vehiclerental.admin;

import com.vehiclerental.admin.CouponService.CouponDto;
import com.vehiclerental.admin.CouponService.CouponRequest;
import com.vehiclerental.common.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Coupon: admin quản lý ở /api/admin/coupons, khách xem mã đang dùng được ở GET /api/coupons/available. */
@RestController
public class CouponController {

    private final CouponService service;

    public CouponController(CouponService service) {
        this.service = service;
    }

    @GetMapping("/api/coupons/available")
    public ApiResponse<List<CouponDto>> available() {
        return ApiResponse.ok(service.available());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/admin/coupons")
    public ApiResponse<List<CouponDto>> all() {
        return ApiResponse.ok(service.all());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/api/admin/coupons")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CouponDto> create(@Valid @RequestBody CouponRequest req) {
        return ApiResponse.ok("Đã tạo mã giảm giá", service.create(req));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/api/admin/coupons/{id}")
    public ApiResponse<CouponDto> update(@PathVariable Long id, @Valid @RequestBody CouponRequest req) {
        return ApiResponse.ok("Đã cập nhật mã giảm giá", service.update(id, req));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/api/admin/coupons/{id}/active")
    public ApiResponse<CouponDto> setActive(@PathVariable Long id, @RequestBody Map<String, Boolean> body) {
        return ApiResponse.ok("Đã cập nhật trạng thái", service.setActive(id, Boolean.TRUE.equals(body.get("active"))));
    }
}
