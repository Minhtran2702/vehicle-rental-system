package com.vehiclerental.auth;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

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
            digits.append("<td style=\"padding:0 5px\"><div style=\"width:46px;height:60px;line-height:60px;text-align:center;")
                    .append("font-size:30px;font-weight:800;color:#1f4063;background:#ffffff;border:2px solid #c9dbee;border-bottom:4px solid #3a6ea5;border-radius:12px\">")
                    .append(c).append("</div></td>");
        }
        String feature = "style=\"width:33%;padding:0 6px;text-align:center;font-size:12px;line-height:1.4;color:#64748b;vertical-align:top\"";
        return "<!DOCTYPE html><html lang=\"vi\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>"
                + "<body style=\"margin:0;padding:0;background:#eaf0f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif\">"
                // dòng xem trước trong hộp thư
                + "<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;color:#eaf0f7\">Mã xác minh của bạn là " + code + ", có hiệu lực trong 5 phút.</div>"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#eaf0f7;padding:32px 12px\"><tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"520\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:520px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(31,64,99,.15)\">"
                // đầu thư: nền xanh navy, vạch vàng phía dưới
                + "<tr><td align=\"center\" style=\"background:#1f4063;background-image:linear-gradient(135deg,#142a42 0%,#1f4063 55%,#3a6ea5 100%);padding:34px 24px 28px\">"
                + "<div style=\"display:inline-block;width:64px;height:64px;line-height:64px;border-radius:32px;background:#ffffff;font-size:32px\">&#128663;</div>"
                + "<div style=\"margin-top:14px;font-size:24px;font-weight:800;color:#ffffff;letter-spacing:.5px\">Vehicle Rental</div>"
                + "<div style=\"margin-top:4px;font-size:13px;color:#b8cde4\">Thuê xe tự lái &middot; Giá rõ ràng &middot; Nhận xe đúng hẹn</div></td></tr>"
                + "<tr><td style=\"background:#f2b632;height:5px;line-height:5px;font-size:0\">&nbsp;</td></tr>"
                // nội dung chính
                + "<tr><td style=\"padding:36px 32px 10px;text-align:center\">"
                + "<h1 style=\"margin:0 0 10px;font-size:22px;line-height:1.3;color:#142a42\">Xác minh địa chỉ email của bạn</h1>"
                + "<p style=\"margin:0 0 26px;font-size:15px;line-height:1.65;color:#475569\">Cảm ơn bạn đã sử dụng Vehicle Rental.<br>Nhập mã gồm 6 chữ số dưới đây vào ứng dụng để tiếp tục.</p>"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:0 auto 22px\"><tr>" + digits + "</tr></table>"
                + "<div style=\"display:inline-block;background:#eef3f9;border-radius:999px;padding:8px 18px;font-size:13px;color:#1f4063\">&#9201; Mã hết hạn sau <b>5 phút</b></div>"
                + "</td></tr>"
                // lưu ý an toàn
                + "<tr><td style=\"padding:28px 32px 8px\">"
                + "<div style=\"background:#fff7ed;border:1px solid #fde1b8;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;color:#92400e\">"
                + "<b>&#128274; Lưu ý an toàn:</b> Vehicle Rental không bao giờ yêu cầu mã này qua điện thoại hay tin nhắn. Tuyệt đối không chia sẻ mã cho bất kỳ ai. "
                + "Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email, tài khoản của bạn vẫn an toàn.</div></td></tr>"
                // ba điểm nổi bật
                + "<tr><td style=\"padding:26px 26px 30px\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>"
                + "<td " + feature + "><div style=\"font-size:22px\">&#128176;</div>Giá &amp; tiền cọc<br>rõ ràng</td>"
                + "<td " + feature + "><div style=\"font-size:22px\">&#9989;</div>Chủ xe<br>được xác thực</td>"
                + "<td " + feature + "><div style=\"font-size:22px\">&#128172;</div>Hỗ trợ<br>7AM &ndash; 10PM</td>"
                + "</tr></table></td></tr>"
                // chân thư
                + "<tr><td style=\"background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 28px;text-align:center;font-size:12px;line-height:1.7;color:#94a3b8\">"
                + "<b style=\"color:#64748b\">Vehicle Rental System</b><br>84A Nguyên Hồng, TP. Hồ Chí Minh<br>"
                + "Đây là email tự động, vui lòng không trả lời thư này.</td></tr>"
                + "</table></td></tr></table></body></html>";
    }
}
