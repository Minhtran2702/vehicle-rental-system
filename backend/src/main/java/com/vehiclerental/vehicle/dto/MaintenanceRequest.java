package com.vehiclerental.vehicle.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record MaintenanceRequest(
        @NotBlank(message = "Please enter an item") @Size(max = 100) String maintenanceType,
        @Size(max = 1000) String description,
        @NotNull(message = "Please enter a cost") @DecimalMin(value = "0", message = "Invalid cost") BigDecimal cost,
        @NotNull(message = "Please choose a date") LocalDate performedDate,
        LocalDate nextDueDate) {
}
