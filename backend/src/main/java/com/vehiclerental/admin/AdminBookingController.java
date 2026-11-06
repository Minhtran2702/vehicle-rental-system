package com.vehiclerental.admin;

import com.vehiclerental.booking.BookingService;
import com.vehiclerental.booking.dto.BookingDtos.BookingDto;
import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.PageResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin xem mọi đơn đặt xe (hồ sơ để hỗ trợ / kiểm duyệt). GET /api/admin/bookings?status=PENDING&page=0&size=20
 * Xem chi tiết một đơn: GET /api/bookings/{id}. Đổi trạng thái hoặc huỷ + hoàn tiền: dùng chung
 * POST /api/bookings/{id}/{confirm|reject|start|complete|cancel}, admin được phép với mọi đơn.
 */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/bookings")
public class AdminBookingController {

    private final BookingService service;

    public AdminBookingController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<BookingDto>> list(@RequestParam(required = false) String status,
                                                      @RequestParam(required = false) String q,
                                                      @RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.adminList(status, q, page, size));
    }
}
