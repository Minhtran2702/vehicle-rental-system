package com.vehiclerental.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vehiclerental.common.AppException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Xác thực idToken do Firebase cấp sau khi người dùng nhập đúng mã OTP, và trả về số điện thoại đã được xác minh (dạng +84...).
 * Cách làm: lấy chứng chỉ công khai của Google, kiểm tra chữ ký RS256, nơi phát hành (iss), project (aud) và hạn dùng (exp).
 * Không cần khoá bí mật nào, chỉ cần FIREBASE_PROJECT_ID.
 * Chế độ dev (FIREBASE_DEV_MODE=true): chấp nhận token dạng "dev:+84909123456" để test khi chưa có Firebase.
 */
@Component
public class FirebasePhoneVerifier {

    private static final String CERT_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

    private final String projectId;
    private final boolean devMode;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private volatile Map<String, PublicKey> keys = Map.of();
    private volatile long keysLoadedAt = 0;

    public FirebasePhoneVerifier(@Value("${app.firebase.project-id:}") String projectId,
                                 @Value("${app.firebase.dev-mode:false}") boolean devMode) {
        this.projectId = projectId == null ? "" : projectId.trim();
        this.devMode = devMode;
    }

    /** Trả về số điện thoại (+84...) đã xác minh, hoặc ném lỗi 400 nếu token sai. */
    public String verifiedPhone(String idToken) {
        if (devMode && idToken.startsWith("dev:")) return idToken.substring(4).trim();
        if (projectId.isEmpty()) throw AppException.badRequest("Máy chủ chưa cấu hình Firebase (đặt FIREBASE_PROJECT_ID)");
        try {
            String[] parts = idToken.split("\\.");
            if (parts.length != 3) throw new IllegalArgumentException("token sai dạng");
            JsonNode header = json.readTree(Base64.getUrlDecoder().decode(parts[0]));
            PublicKey key = keyFor(header.path("kid").asText());
            if (key == null) throw new IllegalArgumentException("không tìm thấy khoá");
            Claims c = Jwts.parser().verifyWith(key)
                    .requireIssuer("https://securetoken.google.com/" + projectId)
                    .requireAudience(projectId)
                    .build().parseSignedClaims(idToken).getPayload();
            String phone = c.get("phone_number", String.class);
            if (phone == null || phone.isBlank()) throw new IllegalArgumentException("token không có số điện thoại");
            return phone;
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw AppException.badRequest("Xác thực số điện thoại không hợp lệ hoặc đã hết hạn, vui lòng gửi lại mã OTP");
        }
    }

    private PublicKey keyFor(String kid) throws Exception {
        PublicKey k = keys.get(kid);
        if (k != null && System.currentTimeMillis() - keysLoadedAt < 3_600_000) return k;
        reload();
        return keys.get(kid);
    }

    private synchronized void reload() throws Exception {
        HttpResponse<String> res = http.send(HttpRequest.newBuilder(URI.create(CERT_URL)).timeout(Duration.ofSeconds(8)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        JsonNode root = json.readTree(res.body());
        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        Map<String, PublicKey> m = new HashMap<>();
        root.fields().forEachRemaining(e -> {
            try {
                X509Certificate cert = (X509Certificate) cf.generateCertificate(new ByteArrayInputStream(e.getValue().asText().getBytes(StandardCharsets.UTF_8)));
                m.put(e.getKey(), cert.getPublicKey());
            } catch (Exception ignored) { }
        });
        keys = m;
        keysLoadedAt = System.currentTimeMillis();
    }

    /** "+84909123456" -> "0909123456" để so với số lưu trong CSDL. */
    public static String toLocal(String e164) {
        String p = e164.replaceAll("[^+0-9]", "");
        if (p.startsWith("+84")) return "0" + p.substring(3);
        return p;
    }
}
