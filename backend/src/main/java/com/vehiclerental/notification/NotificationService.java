package com.vehiclerental.notification;

import com.vehiclerental.common.AppException;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.repository.NotificationRepository;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Thông báo trong ứng dụng (CV69). Mỗi người chỉ xem và đánh dấu thông báo của chính mình. */
@Service
public class NotificationService {

    public record NotificationDto(Long id, String title, String message, String type, boolean read, LocalDateTime createdAt, String refId) {}

    private final NotificationRepository repo;

    public NotificationService(NotificationRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> list(int page, int size) {
        UUID me = SecurityUtils.current().id();
        int s = Math.min(Math.max(size, 1), 50);
        return PageResponse.of(repo.findByUserIdOrderByCreatedAtDesc(me, PageRequest.of(Math.max(page, 0), s)).map(this::toDto));
    }

    @Transactional(readOnly = true)
    public long unreadCount() {
        return repo.countByUserIdAndReadFalse(SecurityUtils.current().id());
    }

    @Transactional
    public NotificationDto markRead(Long id) {
        Notification n = repo.findByIdAndUserId(id, SecurityUtils.current().id()).orElseThrow(() -> AppException.notFound("Không tìm thấy thông báo"));
        n.setRead(true);
        return toDto(repo.save(n));
    }

    @Transactional
    public int markAllRead() {
        return repo.markAllRead(SecurityUtils.current().id());
    }

    /** Xoá các thông báo đã đọc của chính mình. Thông báo chưa đọc được giữ lại. */
    @Transactional
    public int deleteRead() {
        return repo.deleteRead(SecurityUtils.current().id());
    }

    private NotificationDto toDto(Notification n) {
        return new NotificationDto(n.getId(), n.getTitle(), n.getMessage(), n.getType(), n.isRead(), n.getCreatedAt(), n.getRefId());
    }
}
