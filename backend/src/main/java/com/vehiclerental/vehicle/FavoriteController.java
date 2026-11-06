package com.vehiclerental.vehicle;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Card;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** CV69: yêu thích. Cần đăng nhập. */
@RestController
@RequestMapping("/api/favorites")
public class FavoriteController {

    private final FavoriteService service;

    public FavoriteController(FavoriteService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<Card>> list() {
        return ApiResponse.ok(service.list());
    }

    @GetMapping("/ids")
    public ApiResponse<List<UUID>> ids() {
        return ApiResponse.ok(service.ids());
    }

    @PostMapping("/{vehicleId}")
    public ApiResponse<Void> add(@PathVariable UUID vehicleId) {
        service.add(vehicleId);
        return ApiResponse.ok("Đã thêm vào yêu thích", null);
    }

    @DeleteMapping("/{vehicleId}")
    public ApiResponse<Void> remove(@PathVariable UUID vehicleId) {
        service.remove(vehicleId);
        return ApiResponse.ok("Đã bỏ khỏi yêu thích", null);
    }
}
