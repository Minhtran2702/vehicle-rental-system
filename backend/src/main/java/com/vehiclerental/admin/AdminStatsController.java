package com.vehiclerental.admin;

import com.vehiclerental.admin.AdminStatsService.Insights;
import com.vehiclerental.admin.AdminStatsService.Stats;
import com.vehiclerental.admin.AdminStatsService.TopBooked;
import org.springframework.web.bind.annotation.RequestParam;
import com.vehiclerental.common.ApiResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** CV63: số liệu tổng quan cho admin. GET /api/admin/stats */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/stats")
public class AdminStatsController {

    private final AdminStatsService service;

    public AdminStatsController(AdminStatsService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<Stats> stats() {
        return ApiResponse.ok(service.stats());
    }

    @GetMapping("/top-booked")
    public ApiResponse<TopBooked> topBooked(@RequestParam(defaultValue = "day") String period) {
        return ApiResponse.ok(service.topBooked(period));
    }

    @GetMapping("/insights")
    public ApiResponse<Insights> insights() {
        return ApiResponse.ok(service.insights());
    }
}
