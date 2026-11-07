package com.vehiclerental.upload;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.AppException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Tải ảnh lên (ảnh xe, ảnh đại diện). POST /api/uploads, multipart, trường "file". Cần đăng nhập.
 * File lưu trên đĩa của server ở thư mục app.upload-dir, đặt tên ngẫu nhiên; trả về đường dẫn tương đối "/uploads/xxx.jpg"
 * (công khai, xem ở WebConfig). Chỉ nhận jpg, png, webp, gif, tối đa 5MB (giới hạn ở application.yml).
 */
@RestController
@RequestMapping("/api/uploads")
public class UploadController {

    private final Path dir;

    public UploadController(@Value("${app.upload-dir:./uploads}") String uploadDir) throws IOException {
        this.dir = Path.of(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(dir);
    }

    @PostMapping
    public ApiResponse<Map<String, String>> upload(@RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) throw AppException.badRequest("No file selected");
        String ext = detectExtension(file);
        if (ext == null) throw AppException.badRequest("Only jpg, png, webp or gif images are accepted");
        String name = UUID.randomUUID() + "." + ext;
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, dir.resolve(name), StandardCopyOption.REPLACE_EXISTING);
        }
        return ApiResponse.ok("Image uploaded", Map.of("url", "/uploads/" + name));
    }

    /** Đoán loại ảnh theo nội dung (vài byte đầu), không tin vào tên file hay Content-Type do người dùng gửi. */
    private static String detectExtension(MultipartFile f) throws IOException {
        byte[] h = new byte[12];
        int n;
        try (InputStream in = f.getInputStream()) {
            n = in.readNBytes(h, 0, 12);
        }
        if (n >= 3 && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) return "jpg";
        if (n >= 8 && (h[0] & 0xFF) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G') return "png";
        if (n >= 6 && h[0] == 'G' && h[1] == 'I' && h[2] == 'F' && h[3] == '8') return "gif";
        if (n >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F' && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') return "webp";
        return null;
    }
}
