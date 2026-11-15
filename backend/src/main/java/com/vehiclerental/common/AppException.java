package com.vehiclerental.common;

import org.springframework.http.HttpStatus;

/** Lỗi nghiệp vụ có mã HTTP rõ ràng. Dùng các hàm tạo nhanh bên dưới trong service. */
public class AppException extends RuntimeException {

    private final HttpStatus status;
    /** Lỗi theo từng ô nhập (ví dụ email, phone), có thể null. */
    private final java.util.Map<String, String> fields;

    public AppException(HttpStatus status, String message) {
        this(status, message, null);
    }

    public AppException(HttpStatus status, String message, java.util.Map<String, String> fields) {
        super(message);
        this.status = status;
        this.fields = fields;
    }

    public java.util.Map<String, String> getFields() {
        return fields;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public static AppException notFound(String message) {
        return new AppException(HttpStatus.NOT_FOUND, message);
    }

    public static AppException badRequest(String message) {
        return new AppException(HttpStatus.BAD_REQUEST, message);
    }

    public static AppException conflict(String message) {
        return new AppException(HttpStatus.CONFLICT, message);
    }

    public static AppException conflict(String message, java.util.Map<String, String> fields) {
        return new AppException(HttpStatus.CONFLICT, message, fields);
    }

    public static AppException forbidden(String message) {
        return new AppException(HttpStatus.FORBIDDEN, message);
    }

    public static AppException unauthorized(String message) {
        return new AppException(HttpStatus.UNAUTHORIZED, message);
    }
}
