package com.vehiclerental.auth;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.auth.dto.AuthResponse;
import com.vehiclerental.auth.dto.LoginRequest;
import com.vehiclerental.auth.dto.RefreshRequest;
import com.vehiclerental.auth.dto.RegisterRequest;
import com.vehiclerental.auth.dto.TokenPair;
import com.vehiclerental.auth.dto.UserDto;
import com.vehiclerental.common.AppException;
import com.vehiclerental.entity.RefreshToken;
import com.vehiclerental.entity.Role;
import com.vehiclerental.entity.User;
import com.vehiclerental.entity.UserProfile;
import com.vehiclerental.repository.RefreshTokenRepository;
import com.vehiclerental.repository.RoleRepository;
import com.vehiclerental.repository.UserProfileRepository;
import com.vehiclerental.repository.UserRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final RoleRepository roles;
    private final UserProfileRepository profiles;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditService audit;
    private final OtpService otp;

    public AuthService(UserRepository users, RoleRepository roles, UserProfileRepository profiles,
                       RefreshTokenRepository refreshTokens, PasswordEncoder encoder, JwtService jwt, AuditService audit, OtpService otp) {
        this.users = users;
        this.roles = roles;
        this.profiles = profiles;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.audit = audit;
        this.otp = otp;
    }

    /** Kiểm tra email và số điện thoại chưa ai dùng. Trùng thì báo lỗi 409. */
    @Transactional(readOnly = true)
    public void checkAvailable(String email, String phone) {
        if (!email.trim().matches(EmailRules.REGEX)) throw AppException.badRequest("Invalid email (for example: name@gmail.com)");
        if (users.existsByEmailIgnoreCase(email.trim())) throw AppException.conflict("Email is already in use");
        if (phone != null && !phone.isBlank() && !phone.trim().matches(PhoneRules.REGEX)) {
            throw AppException.badRequest("Phone number must have 10 digits");
        }
        if (phone != null && !phone.isBlank() && users.existsByPhone(phone.trim())) {
            throw AppException.conflict("Phone number is already in use");
        }
    }

    /** Đăng ký tài khoản khách thuê (cũng đăng được xe cho thuê). Không tự đăng nhập. */
    @Transactional
    public UserDto register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        checkAvailable(email, req.phone());
        if (!otp.consumeProof(req.otpProof(), email)) {
            throw AppException.badRequest("Please verify your email with the code sent to your inbox before registering");
        }
        if (Period.between(req.dateOfBirth(), LocalDate.now()).getYears() < 18) {
            throw AppException.badRequest("You must be at least 18 years old to register");
        }
        Role role = roles.findByName("CUSTOMER").orElseThrow(() -> new IllegalStateException("Role CUSTOMER is missing in the database"));
        User u = new User();
        u.setRole(role);
        u.setFullName(req.fullName().trim());
        u.setEmail(email);
        u.setPhone(req.phone());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setStatus("ACTIVE");
        u.setEmailVerified(true);
        u = users.save(u);
        UserProfile p = new UserProfile();
        p.setUserId(u.getId());
        p.setDateOfBirth(req.dateOfBirth());
        profiles.save(p);
        audit.log(u.getId(), "USER_REGISTER", "user", u.getId(), null, Map.of("email", email));
        return toDto(u);
    }

    private static void checkPassword(String p) {
        if (p == null || p.length() < 8 || p.length() > 72) throw AppException.badRequest("Password must be 8 to 72 characters");
        if (!p.matches("^(?=.*[A-Za-z])(?=.*\\d).+$")) throw AppException.badRequest("Password must contain both letters and digits");
    }

    /** Quên mật khẩu: gửi mã về email. Email không có tài khoản thì im lặng (không để lộ email nào đã đăng ký). */
    @Transactional(readOnly = true)
    public void forgotPassword(String email) {
        String e = email == null ? "" : email.trim().toLowerCase();
        User u = users.findByEmailIgnoreCase(e).orElse(null);
        if (u == null || !"ACTIVE".equals(u.getStatus())) return;
        otp.send(e);
    }

    /** Đặt lại mật khẩu bằng mã gửi về email. Xong thì mọi phiên đăng nhập cũ bị đăng xuất. */
    @Transactional
    public void resetPassword(String email, String code, String newPassword) {
        checkPassword(newPassword);
        String e = email == null ? "" : email.trim().toLowerCase();
        otp.verifyAndConsume(e, code);
        User u = users.findByEmailIgnoreCase(e).orElseThrow(() -> AppException.badRequest("Code is incorrect or has expired"));
        u.setPasswordHash(encoder.encode(newPassword));
        users.save(u);
        revokeAll(u.getId());
        audit.log(u.getId(), "PASSWORD_RESET", "user", u.getId(), null, Map.of("email", e));
    }

    /** Đổi mật khẩu khi đang đăng nhập: cần nhập đúng mật khẩu hiện tại. */
    @Transactional
    public void changePassword(UUID userId, String oldPassword, String newPassword) {
        User u = users.findById(userId).orElseThrow(() -> AppException.unauthorized("Account does not exist"));
        if (oldPassword == null || !encoder.matches(oldPassword, u.getPasswordHash())) {
            throw AppException.badRequest("Current password is incorrect");
        }
        checkPassword(newPassword);
        if (newPassword.equals(oldPassword)) throw AppException.badRequest("New password must be different from the current password");
        u.setPasswordHash(encoder.encode(newPassword));
        users.save(u);
        audit.log(u.getId(), "PASSWORD_CHANGE", "user", u.getId(), null, Map.of());
    }

    private void revokeAll(UUID userId) {
        for (RefreshToken rt : refreshTokens.findByUserIdAndRevokedFalse(userId)) rt.setRevoked(true);
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        User u = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (u == null || !encoder.matches(req.password(), u.getPasswordHash())) {
            throw AppException.unauthorized("Incorrect email or password");
        }
        if (!"ACTIVE".equals(u.getStatus())) {
            String why = u.getLockReason();
            throw AppException.forbidden("Account has been locked" + (why == null || why.isBlank() ? "" : ". Reason: " + why));
        }
        return new AuthResponse(toDto(u), jwt.createAccessToken(u), newRefreshToken(u.getId()));
    }

    /** Đổi refresh token cũ lấy cặp token mới (token cũ bị thu hồi). */
    @Transactional
    public TokenPair refresh(RefreshRequest req) {
        RefreshToken rt = refreshTokens.findByToken(req.refreshToken())
                .orElseThrow(() -> AppException.unauthorized("Invalid session"));
        if (rt.isRevoked() || rt.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw AppException.unauthorized("Session expired, please sign in again");
        }
        User u = users.findById(rt.getUserId()).orElseThrow(() -> AppException.unauthorized("Account does not exist"));
        if (!"ACTIVE".equals(u.getStatus())) throw AppException.forbidden("Account has been locked");
        rt.setRevoked(true);
        refreshTokens.save(rt);
        return new TokenPair(jwt.createAccessToken(u), newRefreshToken(u.getId()));
    }

    @Transactional
    public void logout(RefreshRequest req) {
        refreshTokens.findByToken(req.refreshToken()).ifPresent(rt -> {
            rt.setRevoked(true);
            refreshTokens.save(rt);
        });
    }

    private String newRefreshToken(UUID userId) {
        RefreshToken rt = new RefreshToken();
        rt.setUserId(userId);
        rt.setToken(UUID.randomUUID() + "." + UUID.randomUUID());
        rt.setExpiresAt(LocalDateTime.now().plusDays(jwt.refreshDays()));
        rt.setRevoked(false);
        refreshTokens.save(rt);
        return rt.getToken();
    }

    public UserDto toDto(User u) {
        String avatar = profiles.findByUserId(u.getId()).map(UserProfile::getAvatarUrl).orElse(null);
        return new UserDto(u.getId(), u.getEmail(), u.getFullName(), u.getRole().getName(), avatar);
    }
}
