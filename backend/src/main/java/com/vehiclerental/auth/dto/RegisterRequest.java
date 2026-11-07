package com.vehiclerental.auth.dto;

import com.vehiclerental.auth.EmailRules;
import com.vehiclerental.auth.PhoneRules;
import java.time.LocalDate;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Please enter your full name") @Size(max = 150, message = "Full name is limited to 150 characters") String fullName,
        @NotBlank(message = "Please enter your email") @Email(message = "Invalid email") @Pattern(regexp = EmailRules.REGEX, message = "Invalid email (for example: name@gmail.com)") @Size(max = 150) String email,
        @Pattern(regexp = PhoneRules.REGEX, message = "Phone number must have 10 digits") String phone,
        @NotBlank(message = "Please enter your password")
        @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Password must contain both letters and digits") String password,
        @NotNull(message = "Please enter your date of birth") @Past(message = "Date of birth must be in the past") LocalDate dateOfBirth,
        /** Chứng nhận từ /api/auth/otp/verify sau khi nhập đúng mã gửi về email. */
        String otpProof) {
}
