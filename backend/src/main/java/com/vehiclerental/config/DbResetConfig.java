package com.vehiclerental.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Làm sạch CSDL đúng MỘT lần trên máy nào bật nó. Mặc định tắt (không làm gì).
 * Bật bằng cách thêm vào file cấu hình riêng của máy (backend/application-local.yml, Git bỏ qua file này):
 *   app.db.reset-token: "ten-bat-ky"
 *   spring.flyway.clean-disabled: false
 * Lần chạy kế tiếp: xóa toàn bộ bảng, tạo lại từ các file migration rồi nạp dữ liệu mẫu mới (DataInitializer).
 * Sau đó tạo file đánh dấu ".db-reset-{token}" trong ~/.vehicle-rental để lần sau không xóa nữa. Muốn xóa lại thì đổi token.
 */
@Configuration
public class DbResetConfig {

    private static final Logger log = LoggerFactory.getLogger(DbResetConfig.class);

    @Bean
    public FlywayMigrationStrategy migrationStrategy(@Value("${app.db.reset-token:}") String token) {
        return flyway -> {
            if (token != null && !token.isBlank()) {
                // Đặt file đánh dấu ở thư mục cố định (home của người dùng), không phụ thuộc thư mục chạy (IDE hay terminal chạy ở đâu cũng như nhau)
                Path dir = Path.of(System.getProperty("user.home"), ".vehicle-rental");
                try { Files.createDirectories(dir); } catch (IOException e) { log.warn("Không tạo được {}: {}", dir, e.getMessage()); }
                Path marker = dir.resolve(".db-reset-" + token.trim().replaceAll("[^A-Za-z0-9._-]", "_"));
                if (!Files.exists(marker)) {
                    log.warn("Đang XÓA SẠCH CSDL theo app.db.reset-token='{}' (chỉ làm một lần)", token);
                    flyway.clean();
                    try {
                        Files.writeString(marker, "Đã làm sạch CSDL lúc " + LocalDateTime.now() + System.lineSeparator());
                    } catch (IOException e) {
                        log.warn("Không ghi được file đánh dấu {}: {}", marker, e.getMessage());
                    }
                }
            }
            flyway.migrate();
        };
    }
}
