package com.vehiclerental.repository;

import com.vehiclerental.entity.Notification;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    Page<Notification> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    long countByUserIdAndReadFalse(UUID userId);

    java.util.Optional<Notification> findByIdAndUserId(Long id, UUID userId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("update Notification n set n.read = true where n.userId = :userId and n.read = false")
    int markAllRead(@org.springframework.data.repository.query.Param("userId") UUID userId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("delete from Notification n where n.userId = :userId and n.read = true")
    int deleteRead(@org.springframework.data.repository.query.Param("userId") UUID userId);

    /** Các thông báo hệ thống đã gửi, gom theo tiêu đề + nội dung: [title, message, thời điểm gửi sớm nhất, số người nhận]. */
    @org.springframework.data.jpa.repository.Query("select n.title, n.message, min(n.createdAt), count(n) from Notification n where n.type = 'SYSTEM' "
            + "group by n.title, n.message order by min(n.createdAt) desc")
    java.util.List<Object[]> broadcasts(org.springframework.data.domain.Pageable pageable);
}
