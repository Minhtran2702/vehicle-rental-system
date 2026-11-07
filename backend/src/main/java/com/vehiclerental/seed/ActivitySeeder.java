package com.vehiclerental.seed;

import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.User;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.ReviewRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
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

    private final DataInitializer base;
    private final UserRepository users;
    private final VehicleRepository vehicles;
    private final BookingRepository bookings;
    private final ReviewRepository reviews;

    public ActivitySeeder(DataInitializer base, UserRepository users, VehicleRepository vehicles, BookingRepository bookings, ReviewRepository reviews) {
        this.base = base;
        this.users = users;
        this.vehicles = vehicles;
        this.bookings = bookings;
        this.reviews = reviews;
    }

    @Override
    @Transactional
    public void run(String... args) {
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
