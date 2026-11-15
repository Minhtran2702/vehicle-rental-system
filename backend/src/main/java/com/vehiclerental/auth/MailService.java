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

    public boolean sendCode(String to, String code) {
        if (!enabled()) return false;
        try {
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, "UTF-8");
            h.setFrom(from, fromName == null || fromName.isBlank() ? from : fromName);
            h.setTo(to);
            h.setSubject("Vehicle Rental verification code: " + code);
            String text = "Your verification code is: " + code
                    + "\nThis code is valid for 5 minutes. If you did not request it, please ignore this email.\n\nVehicle Rental System";
            h.setText(text, html(code));
            sender.send(msg);
            log.info("Verification code sent to {}", to);
            return true;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to send email: " + e.getMessage(), e);
        }
    }

    /** Số điện thoại liên hệ admin (trùng số của tài khoản admin trong dữ liệu mẫu). */
    private static final String ADMIN_PHONE = "0900000001";

    /** Báo cho người dùng biết tài khoản đã bị khoá và lý do. Không ném lỗi, chỉ ghi log nếu gửi không được. */
    public void sendAccountLocked(String to, String name, String reason) {
        if (!enabled() || to == null || to.isBlank()) return;
        try {
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, "UTF-8");
            h.setFrom(from, fromName == null || fromName.isBlank() ? from : fromName);
            h.setTo(to);
            h.setSubject("Your Vehicle Rental account has been locked");
            String hello = name == null || name.isBlank() ? "Hello," : "Hello " + name + ",";
            String text = hello + "\n\nYour account has been locked by an administrator.\nReason: " + reason
                    + "\n\nYou will be signed out and cannot sign in until the account is unlocked. If you think this is a mistake, please reply to this email or call the administrator at "+ADMIN_PHONE+".\n\nVehicle Rental System";
            String safe = reason.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
            String htmlBody = "<div style=\"font-family:'Segoe UI',Arial,sans-serif;max-width:480px;margin:auto;color:#1b2a3a\">"
                    + "<h2 style=\"color:#1f4063\">Your account has been locked</h2>"
                    + "<p>" + (name == null || name.isBlank() ? "Hello," : "Hello " + name.replace("<", "&lt;") + ",") + "</p>"
                    + "<p>An administrator has locked your account.</p>"
                    + "<p style=\"background:#fdf2f2;border-left:4px solid #d93025;padding:10px 14px\"><b>Reason:</b> " + safe + "</p>"
                    + "<p>You will be signed out and cannot sign in until the account is unlocked. If you think this is a mistake, please reply to this email or call the administrator at <b>"+ADMIN_PHONE+"</b>.</p>"
                    + "<p style=\"color:#64748b\">Vehicle Rental System</p></div>";
            h.setText(text, htmlBody);
            sender.send(msg);
            log.info("Account-locked email sent to {}", to);
        } catch (Exception e) {
            log.warn("Failed to send account-locked email to {}: {}", to, e.getMessage());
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
                
                + "<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;color:#eaf0f7\">Your verification code is " + code + ", valid for 5 minutes.</div>"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#eaf0f7;padding:32px 12px\"><tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"520\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:520px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(31,64,99,.15)\">"
                
                + "<tr><td align=\"center\" style=\"background:#1f4063;background-image:linear-gradient(135deg,#142a42 0%,#1f4063 55%,#3a6ea5 100%);padding:34px 24px 28px\">"
                + "<div style=\"display:inline-block;width:64px;height:64px;line-height:64px;border-radius:32px;background:#ffffff;font-size:32px\">&#128663;</div>"
                + "<div style=\"margin-top:14px;font-size:24px;font-weight:800;color:#ffffff;letter-spacing:.5px\">Vehicle Rental</div>"
                + "<div style=\"margin-top:4px;font-size:13px;color:#b8cde4\">Self-drive rentals &middot; Clear pricing &middot; On-time pickup</div></td></tr>"
                + "<tr><td style=\"background:#f2b632;height:5px;line-height:5px;font-size:0\">&nbsp;</td></tr>"
                
                + "<tr><td style=\"padding:36px 32px 10px;text-align:center\">"
                + "<h1 style=\"margin:0 0 10px;font-size:22px;line-height:1.3;color:#142a42\">Verify your email address</h1>"
                + "<p style=\"margin:0 0 26px;font-size:15px;line-height:1.65;color:#475569\">Thank you for using Vehicle Rental.<br>Enter the 6-digit code below in the app to continue.</p>"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:0 auto 22px\"><tr>" + digits + "</tr></table>"
                + "<div style=\"display:inline-block;background:#eef3f9;border-radius:999px;padding:8px 18px;font-size:13px;color:#1f4063\">&#9201; Code expires in <b>5 minutes</b></div>"
                + "</td></tr>"
                
                + "<tr><td style=\"padding:28px 32px 8px\">"
                + "<div style=\"background:#fff7ed;border:1px solid #fde1b8;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;color:#92400e\">"
                + "<b>&#128274; Safety notice:</b> Vehicle Rental never asks for this code by phone or message. Never share it with anyone. "
                + "If you did not make this request, please ignore this email, your account is still safe.</div></td></tr>"
                
                + "<tr><td style=\"padding:26px 26px 30px\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>"
                + "<td " + feature + "><div style=\"font-size:22px\">&#128176;</div>Clear pricing<br>&amp; deposit</td>"
                + "<td " + feature + "><div style=\"font-size:22px\">&#9989;</div>Verified<br>owners</td>"
                + "<td " + feature + "><div style=\"font-size:22px\">&#128172;</div>Support<br>7AM &ndash; 10PM</td>"
                + "</tr></table></td></tr>"
                
                + "<tr><td style=\"background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 28px;text-align:center;font-size:12px;line-height:1.7;color:#94a3b8\">"
                + "<b style=\"color:#64748b\">Vehicle Rental System</b><br>84A Nguyên Hồng, Ho Chi Minh City<br>"
                + "This is an automated email, please do not reply.</td></tr>"
                + "</table></td></tr></table></body></html>";
    }
}
