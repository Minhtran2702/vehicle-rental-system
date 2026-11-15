package com.vehiclerental.vehicle.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** Thông tin cơ bản của xe (dùng khi đăng xe mới và khi sửa xe). */
public record VehicleRequest(
        @NotNull(message = "Please choose a brand") Long brandId,
        @NotNull(message = "Please choose a category") Long categoryId,
        @NotBlank(message = "Please enter the model name") @Size(max = 100) String model,
        @NotBlank(message = "Please enter the license plate")
        @Pattern(regexp = "^\\d{2}[A-Za-z]{1,2}\\d?-(\\d{4,5}|\\d{3}\\.\\d{2})$", message = "License plate format, e.g. 51K-12345 or 51K-1234") String licensePlate,
        @Size(max = 30) String color,
        @NotBlank @Pattern(regexp = "AUTO|MANUAL", message = "Transmission must be AUTO or MANUAL") String transmission,
        @NotBlank @Pattern(regexp = "GASOLINE|DIESEL|ELECTRIC|HYBRID", message = "Fuel must be GASOLINE, DIESEL, ELECTRIC or HYBRID") String fuelType,
        @NotNull @Min(value = 1, message = "Seats must be from 1 to 16") @Max(value = 16, message = "Seats must be from 1 to 16") Integer seats,
        @NotNull @Min(value = 1990, message = "Invalid year of manufacture") @Max(value = 2100, message = "Invalid year of manufacture") Integer year,
        @NotNull @Min(value = 0, message = "Invalid mileage") Integer mileage,
        @NotNull @DecimalMin(value = "50000", message = "Minimum rental price is 50,000 VND") BigDecimal pricePerDay,
        @NotNull @DecimalMin(value = "0", message = "Invalid deposit") BigDecimal securityDeposit,
        @Size(max = 2000) String description) {
}
