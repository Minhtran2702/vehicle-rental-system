package com.vehiclerental.auth;

import com.vehiclerental.common.AppException;
import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * OTP tự quản lý (không cần Firebase). Gửi mã 6 số về số điện thoại; trong lúc phát triển, mã được gửi thành tin nhắn SMS
 * vào máy ảo Android (adb emu sms send) và luôn được in ra console của Back-end.
 * Quy tắc: mã sống 5 phút, gửi lại cách nhau tối thiểu 30 giây, sai quá 5 lần thì phải xin mã mới.
 * Đúng mã thì trả về "proof" dùng một lần (sống 15 phút) để đăng ký chứng minh số điện thoại đã xác minh.
 * Dữ liệu giữ trong bộ nhớ, khởi động lại Back-end là mất (đủ cho dev / demo).
 */
@Service
public class OtpService {

    private static final Logger log = LoggerFactory.getLogger(OtpService.class);

    private record Pending(String code, long expiresAt, long sentAt, int attempts) {}
    private record Proof(String phone, long expiresAt) {}

    private final Map<String, Pending> pending = new ConcurrentHashMap<>();
    private final Map<String, Proof> proofs = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final String mode;
    private final String adb;

    public OtpService(@Value("${app.sms.mode:emulator}") String mode, @Value("${app.sms.adb-path:adb}") String adb) {
        this.mode = mode;
        this.adb = adb;
    }

    public void send(String phone) {
        String p = normalize(phone);
        long now = System.currentTimeMillis();
        Pending old = pending.get(p);
        if (old != null && now - old.sentAt() < 30_000) throw AppException.badRequest("Vui lòng đợi 30 giây rồi gửi lại mã");
        String code = String.format("%06d", random.nextInt(1_000_000));
        pending.put(p, new Pending(code, now + 300_000, now, 0));
        log.info("OTP cho {}: {}", p, code);
        if ("emulator".equalsIgnoreCase(mode)) sendToEmulator(p, code);
    }

    /** Đúng mã thì trả về proof dùng một lần. */
    public String verify(String phone, String code) {
        String p = normalize(phone);
        Pending pd = pending.get(p);
        if (pd == null || pd.expiresAt() < System.currentTimeMillis()) throw AppException.badRequest("Mã OTP đã hết hạn, vui lòng gửi lại");
        if (pd.attempts() >= 5) throw AppException.badRequest("Nhập sai quá nhiều lần, vui lòng gửi lại mã mới");
        if (code == null || !pd.code().equals(code.trim())) {
            pending.put(p, new Pending(pd.code(), pd.expiresAt(), pd.sentAt(), pd.attempts() + 1));
            throw AppException.badRequest("Mã OTP không đúng");
        }
        pending.remove(p);
        String proof = UUID.randomUUID().toString();
        proofs.put(proof, new Proof(p, System.currentTimeMillis() + 900_000));
        return proof;
    }

    /** Dùng proof (một lần) để chứng minh số điện thoại đã xác minh OTP. */
    public boolean consumeProof(String proof, String phone) {
        Proof pr = proofs.remove(proof);
        return pr != null && pr.expiresAt() > System.currentTimeMillis() && pr.phone().equals(normalize(phone));
    }

    private static String normalize(String phone) {
        return FirebasePhoneVerifier.toLocal(phone == null ? "" : phone.trim());
    }

    /** Gửi SMS giả lập vào máy ảo Android đang chạy. Không gửi được thì thôi, mã vẫn nằm trong console. */
    private void sendToEmulator(String phone, String code) {
        try {
            Process pr = new ProcessBuilder(List.of(adb, "-e", "emu", "sms", "send", phone, "VRS: Ma OTP cua ban la " + code + ". Co hieu luc 5 phut."))
                    .redirectErrorStream(true).start();
            if (!pr.waitFor(8, TimeUnit.SECONDS)) pr.destroyForcibly();
        } catch (Exception e) {
            log.warn("Không gửi được SMS vào máy ảo (kiểm tra ADB_PATH và máy ảo đang chạy): {}", e.getMessage());
        }
    }
}
