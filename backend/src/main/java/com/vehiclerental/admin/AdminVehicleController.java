package com.vehiclerental.admin;

import com.vehiclerental.admin.AdminVehicleService.VehicleRow;
import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.PageResponse;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** GET /api/admin/vehicles?q=&status=&page=&size= ; PUT /api/admin/vehicles/{id}/status {"status":"HIDDEN"} */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/vehicles")
public class AdminVehicleController {

    private final AdminVehicleService service;

    public AdminVehicleController(AdminVehicleService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<VehicleRow>> list(@RequestParam(required = false) String q,
                                                      @RequestParam(required = false) String status,
                                                      @RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.list(q, status, page, size));
    }

    @PutMapping("/{id}/status")
    public ApiResponse<VehicleRow> setStatus(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        return ApiResponse.ok(service.setStatus(id, body.get("status"), body.get("reason")));
    }
}
