package com.vehiclerental.admin;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.entity.User;
import com.vehiclerental.repository.NotificationRepository;
import com.vehiclerental.repository.UserRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Admin gửi thông báo hệ thống cho mọi người dùng (không gồm admin, không gồm tài khoản bị khoá). */
@Service
public class AdminNotificationService {

    public record Broadcast(String title, String message, LocalDateTime sentAt, long recipients) {}

    private final NotificationRepository notifications;
    private final UserRepository users;
    private final AuditService audit;

    public AdminNotificationService(NotificationRepository notifications, UserRepository users, AuditService audit) {
        this.notifications = notifications;
        this.users = users;
        this.audit = audit;
    }

    @Transactional
    public Broadcast send(String title, String message) {
        String t = title == null ? "" : title.trim();
        String m = message == null ? "" : message.trim();
        if (t.isEmpty() || m.isEmpty()) throw AppException.badRequest("Please enter a title and a message");
        if (t.length() > 150 || m.length() > 1000) throw AppException.badRequest("Title is limited to 150 characters and message to 1000 characters");
        List<Notification> list = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();
        for (User u : users.findAll()) {
            if ("ADMIN".equals(u.getRole().getName()) || !"ACTIVE".equals(u.getStatus())) continue;
            Notification n = new Notification();
            n.setUserId(u.getId());
            n.setTitle(t);
            n.setMessage(m);
            n.setType("SYSTEM");
            list.add(n);
        }
        notifications.saveAll(list);
        audit.log("NOTIFICATION_BROADCAST", "notification", null, null, Map.of("title", t, "recipients", list.size()));
        return new Broadcast(t, m, now, list.size());
    }

    /** 20 thông báo hệ thống gần nhất đã gửi. */
    @Transactional(readOnly = true)
    public List<Broadcast> history() {
        return notifications.broadcasts(PageRequest.of(0, 20)).stream()
                .map(r -> new Broadcast((String) r[0], (String) r[1], (LocalDateTime) r[2], ((Number) r[3]).longValue())).toList();
    }
}
