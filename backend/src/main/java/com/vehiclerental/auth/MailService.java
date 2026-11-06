package com.vehiclerental.auth;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/** Gửi email qua SMTP (Gmail). Chưa cấu hình MAIL_USERNAME thì không gửi, mã chỉ nằm trong console của Back-end. */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final JavaMailSender sender;
    private final String from;
    private final String fromName;

    public MailService(JavaMailSender sender, @Value("${spring.mail.username:}") String from,
                       @Value("${app.mail.from-name:Vehicle Rental}") String fromName) {
        this.sender = sender;
        this.from = from;
        this.fromName = fromName;
    }

    public boolean enabled() {
        return from != null && !from.isBlank();
    }

    /** Gửi mã xác minh (email HTML có bản chữ thường dự phòng). Trả false nếu chưa cấu hình SMTP; ném lỗi nếu gửi thất bại. */
    public boolean sendCode(String to, String code) {
        if (!enabled()) return false;
        try {
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, "UTF-8");
            h.setFrom(from, fromName == null || fromName.isBlank() ? from : fromName);
            h.setTo(to);
            h.setSubject("Mã xác minh Vehicle Rental: " + code);
            String text = "Mã xác minh của bạn là: " + code
                    + "\nMã có hiệu lực trong 5 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.\n\nVehicle Rental System";
            h.setText(text, html(code));
            sender.send(msg);
            log.info("Đã gửi mã xác minh tới {}", to);
            return true;
        } catch (Exception e) {
            throw new IllegalStateException("Gửi email thất bại: " + e.getMessage(), e);
        }
    }

    private static String html(String code) {
        StringBuilder digits = new StringBuilder();
        for (char c : code.toCharArray()) {
            digits.append("<td style=\"padding:0 4px\"><div style=\"width:44px;height:56px;line-height:56px;text-align:center;")
                    .append("font-size:28px;font-weight:700;color:#1f4063;background:#eef3f9;border:1px solid #d9e5f2;border-radius:10px\">")
                    .append(c).append("</div></td>");
        }
        return "<!DOCTYPE html><html><body style=\"margin:0;padding:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f1f5f9;padding:24px 12px\"><tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"480\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:480px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(15,23,42,.08)\">"
                // đầu thư
                + "<tr><td style=\"background:#1f4063;padding:24px;text-align:center\">"
                + "<div style=\"font-size:22px;font-weight:700;color:#ffffff;letter-spacing:.5px\">&#128663; Vehicle Rental</div>"
                + "<div style=\"font-size:13px;color:#b8cde4;margin-top:4px\">Thuê xe tự lái dễ dàng</div></td></tr>"
                // nội dung
                + "<tr><td style=\"padding:32px 28px 8px;color:#1e293b\">"
                + "<h1 style=\"margin:0 0 12px;font-size:20px;color:#1f4063\">Xác minh email của bạn</h1>"
                + "<p style=\"margin:0 0 20px;font-size:15px;line-height:1.6;color:#475569\">Xin chào, nhập mã bên dưới vào ứng dụng để tiếp tục:</p>"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:0 auto 20px\"><tr>" + digits + "</tr></table>"
                + "<p style=\"margin:0 0 8px;font-size:14px;text-align:center;color:#475569\">Mã có hiệu lực trong <b>5 phút</b>.</p>"
                + "</td></tr>"
                // lưu ý
                + "<tr><td style=\"padding:8px 28px 28px\">"
                + "<div style=\"background:#fff7ed;border-left:4px solid #f59e0b;border-radius:6px;padding:12px 14px;font-size:13px;line-height:1.5;color:#92400e\">"
                + "Vì an toàn, tuyệt đối không chia sẻ mã này cho bất kỳ ai. Nếu bạn không yêu cầu, hãy bỏ qua email này.</div></td></tr>"
                // chân thư
                + "<tr><td style=\"background:#f8fafc;padding:16px 28px;text-align:center;font-size:12px;color:#94a3b8\">"
                + "Email tự động từ Vehicle Rental System, vui lòng không trả lời.</td></tr>"
                + "</table></td></tr></table></body></html>";
    }
}
