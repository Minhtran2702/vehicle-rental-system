package com.vehiclerental.vehicle.dto;

import com.vehiclerental.vehicle.dto.VehicleDtos.ImageDto;
import com.vehiclerental.vehicle.dto.VehicleDtos.LocationDto;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Dữ liệu xe công khai (khách chưa đăng nhập cũng xem được): không có biển số, không có thông tin riêng của chủ xe. */
public final class PublicVehicleDtos {
    private PublicVehicleDtos() {}

    /** Một dòng trong danh sách tìm kiếm. */
    public record Card(UUID id, String name, String brand, String category, int seats, String transmission, String fuelType,
                       BigDecimal pricePerDay, String imageUrl, BigDecimal rating, int reviewCount, String location,
                       String availability, java.time.LocalDateTime freeFrom) {}

    public record Owner(UUID id, String name, String avatarUrl) {}

    /** Trang chi tiết xe. */
    public record Detail(UUID id, String name, Long brandId, String brand, Long categoryId, String category, String model,
                         String licensePlate, String color, String transmission, String fuelType, int seats, int year, int mileage,
                         BigDecimal pricePerDay, BigDecimal securityDeposit, String description, String status,
                         BigDecimal rating, int reviewCount, List<ImageDto> images, List<String> features,
                         LocationDto location, Owner owner, LocalDateTime createdAt) {}
}
