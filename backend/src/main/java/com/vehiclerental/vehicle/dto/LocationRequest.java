package com.vehiclerental.vehicle.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record LocationRequest(
        @NotNull(message = "Missing latitude") @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
        @NotNull(message = "Missing longitude") @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
        @Size(max = 300, message = "Address is limited to 300 characters") String address) {
}
