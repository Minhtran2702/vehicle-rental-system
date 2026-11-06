package com.vehiclerental.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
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

    /** Gửi mã xác minh. Trả false nếu chưa cấu hình SMTP; ném lỗi nếu cấu hình rồi mà gửi thất bại. */
    public boolean sendCode(String to, String code) {
        if (!enabled()) return false;
        SimpleMailMessage m = new SimpleMailMessage();
        m.setFrom(fromName == null || fromName.isBlank() ? from : fromName + " <" + from + ">");
        m.setTo(to);
        m.setSubject("Mã xác minh tài khoản Vehicle Rental: " + code);
        m.setText("Xin chào,\n\nMã xác minh email của bạn là: " + code
                + "\nMã có hiệu lực trong 5 phút. Nếu không phải bạn đăng ký, hãy bỏ qua email này.\n\nVehicle Rental System");
        sender.send(m);
        log.info("Đã gửi mã xác minh tới {}", to);
        return true;
    }
}
