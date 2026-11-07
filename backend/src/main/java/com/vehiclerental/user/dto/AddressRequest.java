package com.vehiclerental.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AddressRequest(
        @NotBlank(message = "Please enter a label") @Size(max = 50) String label,
        @NotBlank(message = "Please enter house number and street") @Size(max = 255) String addressLine,
        @Size(max = 100) String ward,
        @Size(max = 100) String district,
        @NotBlank(message = "Please enter a province / city") @Size(max = 100) String city,
        @Size(max = 100) String country,
        @Size(max = 20) String postalCode,
        Boolean defaultAddress) {
}
