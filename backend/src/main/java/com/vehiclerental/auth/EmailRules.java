package com.vehiclerental.auth;

/** Quy tắc định dạng email dùng chung. Đuôi tên miền phải nằm trong danh sách phổ biến (thêm đuôi mới vào cuối danh sách). */
public final class EmailRules {

    public static final String REGEX =
            "(?i)^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)*\\.(com|net|org|edu|gov|info|biz|io|co|me|dev|app|xyz|vn|us|uk|jp|kr|cn|fr|de|au|ca|sg|th|tw|hk|in|ru)$";

    /** Tên miền hay gõ nhầm → tên miền đúng, để báo lỗi thay vì gửi mã vào địa chỉ không tồn tại. */
    private static final java.util.Map<String, String> TYPOS = java.util.Map.ofEntries(
            java.util.Map.entry("gmial.com", "gmail.com"), java.util.Map.entry("gmai.com", "gmail.com"),
            java.util.Map.entry("gmal.com", "gmail.com"), java.util.Map.entry("gnail.com", "gmail.com"),
            java.util.Map.entry("gamil.com", "gmail.com"), java.util.Map.entry("gmail.co", "gmail.com"),
            java.util.Map.entry("gmail.vn", "gmail.com"), java.util.Map.entry("gmail.net", "gmail.com"),
            java.util.Map.entry("yahooo.com", "yahoo.com"), java.util.Map.entry("yaho.com", "yahoo.com"),
            java.util.Map.entry("hotmal.com", "hotmail.com"), java.util.Map.entry("hotnail.com", "hotmail.com"),
            java.util.Map.entry("outlok.com", "outlook.com"), java.util.Map.entry("outllok.com", "outlook.com"));

    /** Trả tên miền gợi ý nếu email có vẻ gõ nhầm, ngược lại trả null. */
    public static String suggestion(String email) {
        int at = email.lastIndexOf('@');
        return at < 0 ? null : TYPOS.get(email.substring(at + 1).toLowerCase());
    }

    private EmailRules() {
    }
}
