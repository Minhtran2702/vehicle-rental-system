package com.vehiclerental.vehicle.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record FeaturesRequest(@NotNull(message = "Missing feature list") @Size(max = 30, message = "Maximum 30 features") List<String> features) {
}
