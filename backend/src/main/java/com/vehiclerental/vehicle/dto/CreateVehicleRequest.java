package com.vehiclerental.vehicle.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Đăng xe mới: thông tin xe + (tùy chọn) ảnh, tiện ích, vị trí – tạo luôn trong 1 lần gọi. */
public record CreateVehicleRequest(
        @Valid @NotNull(message = "Missing vehicle information") VehicleRequest vehicle,
        @Size(max = 10, message = "Maximum 10 photos") List<String> imageUrls,
        @Size(max = 30, message = "Maximum 30 features") List<String> features,
        @Valid LocationRequest location) {
}
