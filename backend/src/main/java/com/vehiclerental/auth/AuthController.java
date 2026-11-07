package com.vehiclerental.auth;

import com.vehiclerental.auth.dto.AuthResponse;
import com.vehiclerental.auth.dto.LoginRequest;
import com.vehiclerental.auth.dto.RefreshRequest;
import com.vehiclerental.auth.dto.RegisterRequest;
import com.vehiclerental.auth.dto.TokenPair;
import com.vehiclerental.auth.dto.UserDto;
import com.vehiclerental.common.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;

    private final OtpService otp;

    public AuthController(AuthService service, OtpService otp) {
        this.service = service;
        this.otp = otp;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserDto> register(@Valid @RequestBody RegisterRequest req) {
        return ApiResponse.ok("Registration successful", service.register(req));
    }

    @GetMapping("/check")
    public ApiResponse<Void> check(@RequestParam String email, @RequestParam(required = false) String phone) {
        service.checkAvailable(email, phone);
        return ApiResponse.ok("Available for registration", null);
    }

    /** Gửi mã xác minh về email. Body: {"email":"a@gmail.com"} */
    @PostMapping("/otp/send")
    public ApiResponse<Void> otpSend(@RequestBody java.util.Map<String, String> body) {
        otp.send(body.get("email"));
        return ApiResponse.ok("Verification code sent to your email", null);
    }

    /** Kiểm tra mã. Đúng thì trả về proof để gửi kèm lúc đăng ký. Body: {"email":"...","code":"123456"} */
    @PostMapping("/otp/verify")
    public ApiResponse<java.util.Map<String, String>> otpVerify(@RequestBody java.util.Map<String, String> body) {
        return ApiResponse.ok("Verification successful", java.util.Map.of("proof", otp.verify(body.get("email"), body.get("code"))));
    }

    /** Quên mật khẩu: gửi mã về email. Body: {"email":"..."} */
    @PostMapping("/forgot-password")
    public ApiResponse<Void> forgotPassword(@RequestBody java.util.Map<String, String> body) {
        service.forgotPassword(body.get("email"));
        return ApiResponse.ok("If the email is registered, a verification code has been sent", null);
    }

    /** Đặt lại mật khẩu. Body: {"email":"...","code":"123456","newPassword":"..."} */
    @PostMapping("/reset-password")
    public ApiResponse<Void> resetPassword(@RequestBody java.util.Map<String, String> body) {
        service.resetPassword(body.get("email"), body.get("code"), body.get("newPassword"));
        return ApiResponse.ok("Password has been reset, please sign in", null);
    }

    @PostMapping("/login")
    public ApiResponse<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return ApiResponse.ok("Signed in successfully", service.login(req));
    }

    @PostMapping("/refresh")
    public ApiResponse<TokenPair> refresh(@Valid @RequestBody RefreshRequest req) {
        return ApiResponse.ok(service.refresh(req));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(@Valid @RequestBody RefreshRequest req) {
        service.logout(req);
        return ApiResponse.ok("Signed out", null);
    }
}
