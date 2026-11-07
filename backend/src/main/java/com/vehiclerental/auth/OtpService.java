package com.vehiclerental.auth;

import com.vehiclerental.common.AppException;
import java.security.SecureRandom;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Mã xác minh email (6 số). Mã sống 5 phút, gửi lại cách nhau tối thiểu 30 giây, sai quá 5 lần thì phải xin mã mới.
 * Đúng mã thì trả về "proof" dùng một lần (sống 15 phút) để đăng ký chứng minh email đã xác minh.
 * Dữ liệu giữ trong bộ nhớ, khởi động lại Back-end là mất (đủ cho dev / demo).
 */
@Service
public class OtpService {

    private static final Logger log = LoggerFactory.getLogger(OtpService.class);

    private record Pending(String code, long expiresAt, long sentAt, int attempts) {}
    private record Proof(String email, long expiresAt) {}

    private final Map<String, Pending> pending = new ConcurrentHashMap<>();
    private final Map<String, Proof> proofs = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final MailService mail;
    private final java.util.concurrent.ExecutorService mailPool = java.util.concurrent.Executors.newFixedThreadPool(2);

    public OtpService(MailService mail) {
        this.mail = mail;
    }

    public void send(String email) {
        String e = normalize(email);
        if (!e.matches(EmailRules.REGEX)) throw AppException.badRequest("Invalid email (for example: name@gmail.com)");
        String fix = EmailRules.suggestion(e);
        if (fix != null) throw AppException.badRequest("The email looks mistyped, did you mean @" + fix + " ?");
        long now = System.currentTimeMillis();
        Pending old = pending.get(e);
        if (old != null && now - old.sentAt() < 30_000) throw AppException.badRequest("Please wait 30 seconds before requesting another code");
        String code = String.format("%06d", random.nextInt(1_000_000));
        log.info("Verification code for {}: {}", e, code);
        pending.put(e, new Pending(code, now + 300_000, now, 0));
        // Gửi mail ở luồng riêng: kết nối SMTP lần đầu có thể mất vài chục giây, không để app phải chờ
        mailPool.execute(() -> {
            try {
                mail.sendCode(e, code);
            } catch (Exception ex) {
                log.warn("Failed to send email to {}: {}", e, ex.getMessage());
                pending.remove(e);   // cho phép gửi lại ngay
            }
        });
    }

    /** Đúng mã thì trả về proof dùng một lần. */
    public String verify(String email, String code) {
        String e = normalize(email);
        Pending pd = pending.get(e);
        if (pd == null || pd.expiresAt() < System.currentTimeMillis()) throw AppException.badRequest("Code has expired, please request a new one");
        if (pd.attempts() >= 5) throw AppException.badRequest("Too many wrong attempts, please request a new code");
        if (code == null || !pd.code().equals(code.trim())) {
            pending.put(e, new Pending(pd.code(), pd.expiresAt(), pd.sentAt(), pd.attempts() + 1));
            throw AppException.badRequest("Verification code is incorrect");
        }
        pending.remove(e);
        String proof = UUID.randomUUID().toString();
        proofs.put(proof, new Proof(e, System.currentTimeMillis() + 900_000));
        return proof;
    }

    /** Kiểm tra mã và dùng luôn (không cần proof), ví dụ khi đặt lại mật khẩu. Sai thì ném lỗi. */
    public void verifyAndConsume(String email, String code) {
        proofs.remove(verify(email, code));
    }

    /** Dùng proof (một lần) để chứng minh email đã xác minh. */
    public boolean consumeProof(String proof, String email) {
        if (proof == null) return false;
        Proof pr = proofs.remove(proof);
        return pr != null && pr.expiresAt() > System.currentTimeMillis() && pr.email().equals(normalize(email));
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }
}
