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
        @NotBlank(message = "Vui lòng nhập họ tên") @Size(max = 150, message = "Họ tên tối đa 150 ký tự") String fullName,
        @NotBlank(message = "Vui lòng nhập email") @Email(message = "Email không hợp lệ") @Pattern(regexp = EmailRules.REGEX, message = "Email không hợp lệ (ví dụ: ten@gmail.com)") @Size(max = 150) String email,
        @Pattern(regexp = PhoneRules.REGEX, message = "Số điện thoại gồm 10 số") String phone,
        @NotBlank(message = "Vui lòng nhập mật khẩu")
        @Size(min = 8, max = 72, message = "Mật khẩu từ 8 đến 72 ký tự")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Mật khẩu cần có cả chữ và số") String password,
        @NotNull(message = "Vui lòng nhập ngày sinh") @Past(message = "Ngày sinh phải ở quá khứ") LocalDate dateOfBirth,
        /** Chứng nhận từ /api/auth/otp/verify sau khi nhập đúng mã gửi về email. */
        String otpProof) {
}
