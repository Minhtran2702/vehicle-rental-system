package com.vehiclerental.seed;

import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.User;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.entity.UserProfile;
import com.vehiclerental.repository.ReviewRepository;
import com.vehiclerental.repository.UserProfileRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bổ sung dữ liệu hoạt động cho các xe đã có: mỗi xe vài chuyến đã hoàn thành rải đều trong ~6 tháng gần đây,
 * đa số có đánh giá (điểm và nhận xét khác nhau) để biểu đồ thống kê và trang đánh giá có nhiều dữ liệu.
 * Chạy sau DataInitializer. Không xoá gì, và chỉ chạy khi hệ thống còn ít đánh giá (dưới 120) nên không lặp lại.
 */
@Component
@Order(2)
public class ActivitySeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(ActivitySeeder.class);
    private static final List<String> CUSTOMERS = List.of("phamquocbao.khach@gmail.com", "hoangthilan.khach@gmail.com",
            "vominhtuan.khach@gmail.com", "dangthuha.khach@gmail.com", "buiquangvinh.khach@gmail.com", "ngothanhtam.khach@gmail.com");
    private static final String[] METHODS = {"BANK_TRANSFER", "MOMO", "VNPAY", "CASH", "CREDIT_CARD"};
    private static final List<String> HOLDING = List.of("PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED");

    private static final String[][] COMMENTS = {
            {"Xe không như mô tả, hơi cũ và có mùi. Mong chủ xe kiểm tra lại.", "Giao xe trễ gần một tiếng, xe chưa được vệ sinh kỹ."},
            {"Xe tạm ổn nhưng giao nhận hơi lâu, cần cải thiện thêm.", "Xe chạy được nhưng nội thất đã xuống cấp so với ảnh.", "Giá hơi cao so với chất lượng xe."},
            {"Xe ổn, giá hợp lý, chủ xe trả lời tin nhắn nhanh.", "Chuyến đi bình thường, xe sạch sẽ, không có gì để phàn nàn.", "Xe chạy ổn định, thủ tục khá nhanh gọn.", "Xe đúng như ảnh, điều hoà mát, sẽ cân nhắc thuê lại."},
            {"Xe sạch sẽ, chạy êm, chủ xe nhiệt tình hướng dẫn.", "Giao nhận đúng giờ, thủ tục nhanh gọn, xe đẹp.", "Đi gia đình rất thoải mái, xe rộng rãi và tiết kiệm xăng.", "Giá hợp lý, xe đúng mô tả, sẽ thuê lại lần sau.", "Chủ xe thân thiện, hỗ trợ nhiệt tình khi cần, xe mới và thơm."},
            {"Trải nghiệm tuyệt vời! Xe như mới, chủ xe cực kỳ chu đáo.", "Chuyến đi đường dài rất êm, xe vận hành mượt, chắc chắn sẽ giới thiệu bạn bè.", "Dịch vụ 10 điểm, xe sạch bóng, giao nhận đúng hẹn.", "Xe đẹp hơn mong đợi, chủ xe còn tặng nước và khăn lạnh.", "Thuê lần thứ hai rồi, lần nào cũng hài lòng. Rất đáng tiền."}
    };

    /** Ngày sinh và giới tính của các tài khoản mẫu (email -> {yyyy-MM-dd, MALE|FEMALE|OTHER}). */
    private static final Map<String, String[]> PROFILES = Map.ofEntries(
            Map.entry("admin.vrs2026@gmail.com", new String[]{"1990-05-12", "OTHER"}),
            Map.entry("nguyenvanhung.chuxe@gmail.com", new String[]{"1984-03-21", "MALE"}),
            Map.entry("tranthimai.chuxe@gmail.com", new String[]{"1988-11-02", "FEMALE"}),
            Map.entry("levanduc.chuxe@gmail.com", new String[]{"1979-07-15", "MALE"}),
            Map.entry("phamthihanh.chuxe@gmail.com", new String[]{"1992-01-28", "FEMALE"}),
            Map.entry("vohoangnam.chuxe@gmail.com", new String[]{"1986-09-09", "MALE"}),
            Map.entry("dangminhkhoa.chuxe@gmail.com", new String[]{"1995-04-30", "MALE"}),
            Map.entry("phamquocbao.khach@gmail.com", new String[]{"1998-08-19", "MALE"}),
            Map.entry("hoangthilan.khach@gmail.com", new String[]{"2000-02-14", "FEMALE"}),
            Map.entry("vominhtuan.khach@gmail.com", new String[]{"1996-12-05", "MALE"}),
            Map.entry("dangthuha.khach@gmail.com", new String[]{"1999-06-23", "FEMALE"}),
            Map.entry("buiquangvinh.khach@gmail.com", new String[]{"1994-10-11", "MALE"}),
            Map.entry("ngothanhtam.khach@gmail.com", new String[]{"2001-03-08", "FEMALE"}));

    private final UserProfileRepository profiles;
    private final DataInitializer base;
    private final UserRepository users;
    private final VehicleRepository vehicles;
    private final BookingRepository bookings;
    private final ReviewRepository reviews;

    public ActivitySeeder(UserProfileRepository profiles, DataInitializer base, UserRepository users, VehicleRepository vehicles, BookingRepository bookings, ReviewRepository reviews) {
        this.profiles = profiles;
        this.base = base;
        this.users = users;
        this.vehicles = vehicles;
        this.bookings = bookings;
        this.reviews = reviews;
    }

    /** Điền ngày sinh / giới tính cho tài khoản mẫu còn thiếu (không ghi đè dữ liệu người dùng đã nhập). */
    private void fillProfiles() {
        int n = 0;
        for (var e : PROFILES.entrySet()) {
            var u = users.findByEmailIgnoreCase(e.getKey()).orElse(null);
            if (u == null) continue;
            UserProfile p = profiles.findByUserId(u.getId()).orElseGet(() -> {
                UserProfile np = new UserProfile();
                np.setUserId(u.getId());
                return np;
            });
            boolean changed = false;
            if (p.getDateOfBirth() == null) { p.setDateOfBirth(LocalDate.parse(e.getValue()[0])); changed = true; }
            if (p.getGender() == null || p.getGender().isBlank()) { p.setGender(e.getValue()[1]); changed = true; }
            if (changed) { profiles.save(p); n++; }
        }
        if (n > 0) log.info("Đã điền ngày sinh, giới tính cho {} tài khoản mẫu", n);
    }

    @Override
    @Transactional
    public void run(String... args) {
        fillProfiles();
        if (reviews.count() >= 120) return;
        List<User> customers = new ArrayList<>();
        for (String email : CUSTOMERS) users.findByEmailIgnoreCase(email).ifPresent(customers::add);
        if (customers.isEmpty()) return;

        List<Vehicle> all = new ArrayList<>(vehicles.findAll());
        all.sort(Comparator.comparing(Vehicle::getLicensePlate));
        Random rnd = new Random(2026);
        LocalDateTime now = LocalDateTime.now();
        int trips = 0, rated = 0;
        for (Vehicle v : all) {
            int n = 2 + rnd.nextInt(3); // 2 - 4 chuyến mỗi xe
            for (int i = 0; i < n; i++) {
                int len = 1 + rnd.nextInt(4);
                LocalDateTime from = now.minusDays(4L + rnd.nextInt(172) + len).withHour(8 + rnd.nextInt(8)).withMinute(0).withSecond(0).withNano(0);
                LocalDateTime to = from.plusDays(len);
                if (bookings.existsOverlap(v.getId(), HOLDING, from, to)) continue;
                User c = customers.get(rnd.nextInt(customers.size()));
                Booking b = base.booking(c, v, from, to, "COMPLETED", null);
                base.pay(b, METHODS[rnd.nextInt(METHODS.length)], false);
                trips++;
                if (rnd.nextInt(100) < 85) {
                    int r = rnd.nextInt(100);
                    int stars = r < 45 ? 5 : r < 80 ? 4 : r < 94 ? 3 : r < 98 ? 2 : 1;
                    String[] pool = COMMENTS[stars - 1];
                    base.review(b, stars, pool[rnd.nextInt(pool.length)]);
                    rated++;
                }
            }
        }
        all.forEach(base::refreshRating);
        log.info("Đã bổ sung {} chuyến thuê đã hoàn thành, {} đánh giá cho {} xe", trips, rated, all.size());
    }
}
