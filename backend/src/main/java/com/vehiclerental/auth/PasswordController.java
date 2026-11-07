package com.vehiclerental.auth;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.SecurityUtils;
import java.util.Map;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Đổi mật khẩu khi đang đăng nhập (cần token). */
@RestController
@RequestMapping("/api/users/me/password")
public class PasswordController {

    private final AuthService service;

    public PasswordController(AuthService service) {
        this.service = service;
    }

    /** Body: {"oldPassword":"...","newPassword":"..."} */
    @PutMapping
    public ApiResponse<Void> change(@RequestBody Map<String, String> body) {
        service.changePassword(SecurityUtils.current().id(), body.get("oldPassword"), body.get("newPassword"));
        return ApiResponse.ok("Password changed", null);
    }
}
