package com.vehiclerental.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record RefreshRequest(@NotBlank(message = "Missing refreshToken") String refreshToken) {
}
