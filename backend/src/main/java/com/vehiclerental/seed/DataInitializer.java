package com.vehiclerental.seed;

import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.BookingStatusHistory;
import com.vehiclerental.entity.Brand;
import com.vehiclerental.entity.Category;
import com.vehiclerental.entity.MaintenanceRecord;
import com.vehiclerental.entity.Payment;
import com.vehiclerental.entity.Review;
import com.vehiclerental.entity.User;
import com.vehiclerental.entity.UserProfile;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.entity.VehicleFeature;
import com.vehiclerental.entity.VehicleImage;
import com.vehiclerental.entity.VehicleLocation;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.BookingStatusHistoryRepository;
import com.vehiclerental.repository.BrandRepository;
import com.vehiclerental.repository.CategoryRepository;
import com.vehiclerental.repository.MaintenanceRecordRepository;
import com.vehiclerental.repository.PaymentMethodRepository;
import com.vehiclerental.repository.PaymentRepository;
import com.vehiclerental.repository.ReviewRepository;
import com.vehiclerental.repository.RoleRepository;
import com.vehiclerental.repository.UserProfileRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleFeatureRepository;
import com.vehiclerental.repository.VehicleImageRepository;
import com.vehiclerental.repository.VehicleLocationRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tạo dữ liệu mẫu khi chạy lần đầu (bảng users còn trống) để có tài khoản đăng nhập và vài xe để test.
 * Mật khẩu tất cả tài khoản mẫu: 123456
 *   admin@vrs.local (ADMIN) · chủ xe: owner@vrs.local, owner2@vrs.local, owner3@vrs.local
 *   khách thuê: user@vrs.local, khach2@vrs.local ... khach6@vrs.local
 * Kèm 12 xe và vài đơn đặt xe ở đủ trạng thái (hoàn thành có đánh giá, chờ duyệt, đã xác nhận, đang thuê, đã huỷ).
 */
@Component
@Order(1)
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository users;
    private final RoleRepository roles;
    private final UserProfileRepository profiles;
    private final BrandRepository brands;
    private final CategoryRepository categories;
    private final VehicleRepository vehicles;
    private final VehicleImageRepository images;
    private final VehicleFeatureRepository features;
    private final VehicleLocationRepository locations;
    private final MaintenanceRecordRepository maintenance;
    private final PasswordEncoder encoder;
    private final com.vehiclerental.repository.CouponRepository coupons;
    private final BookingRepository bookings;
    private final BookingStatusHistoryRepository history;
    private final PaymentRepository payments;
    private final PaymentMethodRepository paymentMethods;
    private final ReviewRepository reviews;

    public DataInitializer(UserRepository users, RoleRepository roles, UserProfileRepository profiles, BrandRepository brands,
                           CategoryRepository categories, VehicleRepository vehicles, VehicleImageRepository images,
                           VehicleFeatureRepository features, VehicleLocationRepository locations,
                           MaintenanceRecordRepository maintenance, PasswordEncoder encoder, BookingRepository bookings,
                           BookingStatusHistoryRepository history, PaymentRepository payments,
                           PaymentMethodRepository paymentMethods, ReviewRepository reviews,
                           com.vehiclerental.repository.CouponRepository coupons) {
        this.users = users;
        this.roles = roles;
        this.profiles = profiles;
        this.brands = brands;
        this.categories = categories;
        this.vehicles = vehicles;
        this.images = images;
        this.features = features;
        this.locations = locations;
        this.maintenance = maintenance;
        this.encoder = encoder;
        this.coupons = coupons;
        this.bookings = bookings;
        this.history = history;
        this.payments = payments;
        this.paymentMethods = paymentMethods;
        this.reviews = reviews;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (users.count() > 0) return;
        log.info("Bảng users trống → tạo dữ liệu mẫu");

        User admin = user("Quản trị viên", "admin@vrs.local", "0900000001", "ADMIN");
        User owner = user("Chủ Xe Một", "owner@vrs.local", "0900000002", "CUSTOMER");
        User owner2 = user("Chủ Xe Hai", "owner2@vrs.local", "0900000003", "CUSTOMER");
        User owner3 = user("Chủ Xe Ba", "owner3@vrs.local", "0900000005", "CUSTOMER");
        User c1 = user("Khách Thuê Xe", "user@vrs.local", "0900000004", "CUSTOMER");
        User c2 = user("Nguyễn Văn An", "khach2@vrs.local", "0900000006", "CUSTOMER");
        User c3 = user("Trần Thị Bình", "khach3@vrs.local", "0900000007", "CUSTOMER");
        User c4 = user("Lê Minh Châu", "khach4@vrs.local", "0900000008", "CUSTOMER");
        User c5 = user("Phạm Quốc Dũng", "khach5@vrs.local", "0900000009", "CUSTOMER");
        user("Võ Thu Hà", "khach6@vrs.local", "0900000010", "CUSTOMER");

        Vehicle vios = vehicle(owner, "Toyota", "Sedan", "Vios", "51K-123.45", "Trắng", "AUTO", "GASOLINE", 5, 2022, 25000, 600000, 3000000,
                "Xe sedan tiết kiệm xăng, phù hợp đi trong thành phố.", List.of("Bluetooth", "Camera lùi", "Cảm biến lùi"), 10.7769, 106.7009);
        Vehicle crv = vehicle(owner, "Honda", "SUV", "CR-V", "51H-456.78", "Đen", "AUTO", "GASOLINE", 7, 2021, 40000, 1100000, 5000000,
                "SUV 7 chỗ rộng rãi cho gia đình.", List.of("Bluetooth", "Cửa sổ trời", "Camera 360"), 10.8231, 106.6297);
        Vehicle mazda3 = vehicle(owner, "Mazda", "Sedan", "Mazda3", "30G-222.33", "Đỏ", "AUTO", "GASOLINE", 5, 2023, 12000, 800000, 4000000,
                "Thiết kế đẹp, lái êm.", List.of("Apple CarPlay", "Camera lùi"), 10.7626, 106.6602);
        vehicle(owner, "Hyundai", "Hatchback", "i10", "59A-111.22", "Bạc", "MANUAL", "GASOLINE", 5, 2020, 60000, 450000, 2000000,
                "Nhỏ gọn, dễ đậu xe, tiết kiệm.", List.of("Bluetooth"), 10.8012, 106.7144);
        Vehicle carnival = vehicle(owner2, "Kia", "MPV", "Carnival", "51G-789.01", "Xám", "AUTO", "DIESEL", 7, 2022, 30000, 1500000, 6000000,
                "MPV cao cấp, ghế thương gia.", List.of("Ghế massage", "Cửa lùa điện", "Camera 360"), 10.7721, 106.698);
        Vehicle vf8 = vehicle(owner2, "VinFast", "Electric", "VF 8", "51L-345.67", "Xanh", "AUTO", "ELECTRIC", 5, 2023, 8000, 1300000, 6000000,
                "SUV điện, vận hành êm, sạc nhanh.", List.of("Màn hình lớn", "Cảnh báo điểm mù", "Camera 360"), 10.7314, 106.7217);
        Vehicle ranger = vehicle(owner2, "Ford", "Pickup", "Ranger", "61C-555.66", "Cam", "MANUAL", "DIESEL", 5, 2021, 50000, 1000000, 5000000,
                "Bán tải mạnh mẽ, đi địa hình tốt.", List.of("Camera lùi", "Thùng sau rộng"), 10.9804, 106.6519);
        Vehicle exciter = vehicle(owner2, "Yamaha", "Motorbike", "Exciter 155", "59X1-678.90", "Xanh GP", "MANUAL", "GASOLINE", 2, 2022, 9000, 150000, 1000000,
                "Xe côn tay thể thao.", List.of("Mũ bảo hiểm"), 10.7872, 106.6712);
        vehicle(owner3, "Toyota", "SUV", "Fortuner", "51F-808.09", "Trắng ngọc trai", "AUTO", "DIESEL", 7, 2022, 28000, 1250000, 5500000,
                "SUV 7 chỗ máy dầu, đi tỉnh rất khoẻ.", List.of("Bluetooth", "Camera 360", "Cảm biến lùi"), 10.7769, 106.7009);
        vehicle(owner3, "Honda", "Sedan", "City", "51A-246.80", "Xám", "AUTO", "GASOLINE", 5, 2023, 15000, 650000, 3000000,
                "Sedan gọn gàng, tiết kiệm nhiên liệu.", List.of("Apple CarPlay", "Camera lùi"), 10.7942, 106.7211);
        vehicle(owner3, "Tesla", "Electric", "Model 3", "51K-999.99", "Đen", "AUTO", "ELECTRIC", 5, 2022, 20000, 1800000, 8000000,
                "Xe điện cao cấp, tự lái hỗ trợ.", List.of("Màn hình lớn", "Autopilot", "Cửa sổ trời"), 10.7305, 106.7183);
        vehicle(owner3, "Suzuki", "Motorbike", "Raider R150", "59C1-135.79", "Đỏ đen", "MANUAL", "GASOLINE", 2, 2021, 14000, 140000, 1000000,
                "Xe côn tay mạnh mẽ.", List.of("Mũ bảo hiểm"), 10.8105, 106.6785);

        LocalDateTime now = LocalDateTime.now();
        // Hoàn thành, đã thanh toán, có đánh giá
        Booking b1 = booking(c1, vios, now.minusDays(30), now.minusDays(28), "COMPLETED", "WELCOME10");
        pay(b1, "BANK_TRANSFER", false);
        review(b1, 5, "Xe sạch, chủ xe thân thiện, giao nhận đúng giờ.");
        Booking b2 = booking(c2, crv, now.minusDays(20), now.minusDays(17), "COMPLETED", null);
        pay(b2, "MOMO", false);
        review(b2, 4, "Xe rộng rãi, đi gia đình thoải mái.");
        // Hoàn thành nhưng chưa đánh giá (để thử viết đánh giá)
        Booking b3 = booking(c3, mazda3, now.minusDays(10), now.minusDays(8), "COMPLETED", null);
        pay(b3, "CASH", false);
        // Đã xác nhận, chưa thanh toán (để thử thanh toán)
        booking(c1, carnival, now.plusDays(5), now.plusDays(7), "CONFIRMED", null);
        // Chờ chủ xe duyệt (để thử chấp nhận / từ chối)
        booking(c2, vf8, now.plusDays(9), now.plusDays(11), "PENDING", "SAVE100K");
        // Đang thuê, đã thanh toán
        Booking b6 = booking(c5, exciter, now.minusDays(1), now.plusDays(1), "IN_PROGRESS", null);
        pay(b6, "VNPAY", false);
        // Đã huỷ, đã hoàn tiền 100%
        Booking b7 = booking(c4, ranger, now.plusDays(20), now.plusDays(22), "CANCELLED", null);
        pay(b7, "CREDIT_CARD", true);
        refreshRating(vios);
        refreshRating(crv);

        log.info("Đã tạo {} user, {} xe mẫu (mật khẩu 123456). Admin: {}", users.count(), vehicles.count(), admin.getEmail());
    }

    private Booking booking(User customer, Vehicle v, LocalDateTime from, LocalDateTime to, String status, String couponCode) {
        int days = (int) Math.max(1, Math.ceil(java.time.Duration.between(from, to).toMinutes() / 1440.0));
        BigDecimal subtotal = v.getPricePerDay().multiply(BigDecimal.valueOf(days));
        BigDecimal discount = BigDecimal.ZERO;
        Booking b = new Booking();
        if (couponCode != null) {
            var coupon = coupons.findByCodeIgnoreCase(couponCode).orElse(null);
            if (coupon != null) {
                b.setCouponId(coupon.getId());
                discount = "PERCENT".equals(coupon.getDiscountType())
                        ? subtotal.multiply(coupon.getDiscountValue()).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                        : coupon.getDiscountValue();
                if (coupon.getMaxDiscount() != null && discount.compareTo(coupon.getMaxDiscount()) > 0) discount = coupon.getMaxDiscount();
                if (discount.compareTo(subtotal) > 0) discount = subtotal;
            }
        }
        BigDecimal tax = subtotal.subtract(discount).multiply(new BigDecimal("0.10")).setScale(0, RoundingMode.HALF_UP);
        b.setCustomerId(customer.getId());
        b.setVehicleId(v.getId());
        b.setPickupDatetime(from.withNano(0));
        b.setReturnDatetime(to.withNano(0));
        b.setPickupLocation("Quận 1, TP. Hồ Chí Minh");
        b.setReturnLocation("Quận 1, TP. Hồ Chí Minh");
        b.setTotalDays(BigDecimal.valueOf(days));
        b.setSubtotal(subtotal);
        b.setDiscount(discount);
        b.setTax(tax);
        b.setTotalAmount(subtotal.subtract(discount).add(tax));
        b.setStatus(status);
        b = bookings.save(b);
        history.save(new BookingStatusHistory(b.getId(), "PENDING", customer.getId(), "Khách gửi yêu cầu đặt xe"));
        if (!"PENDING".equals(status)) {
            String note = "CANCELLED".equals(status) ? "Khách huỷ đơn" : "Chủ xe chấp nhận";
            history.save(new BookingStatusHistory(b.getId(), "CANCELLED".equals(status) ? "CANCELLED" : "CONFIRMED", v.getOwnerId(), note));
            if ("IN_PROGRESS".equals(status) || "COMPLETED".equals(status)) history.save(new BookingStatusHistory(b.getId(), "IN_PROGRESS", v.getOwnerId(), "Giao xe"));
            if ("COMPLETED".equals(status)) history.save(new BookingStatusHistory(b.getId(), "COMPLETED", v.getOwnerId(), "Hoàn thành chuyến"));
        }
        return b;
    }

    private void pay(Booking b, String methodCode, boolean refunded) {
        Payment p = new Payment();
        p.setBookingId(b.getId());
        p.setPaymentMethodId(paymentMethods.findByCodeIgnoreCase(methodCode).orElseThrow().getId());
        p.setAmount(b.getTotalAmount());
        p.setStatus(refunded ? "REFUNDED" : "PAID");
        p.setTransactionRef("TXN-SEED" + Integer.toHexString(b.getId().hashCode()).toUpperCase());
        p.setPaidAt(b.getPickupDatetime().minusDays(3));
        p.setRefundAmount(refunded ? b.getTotalAmount() : BigDecimal.ZERO);
        if (refunded) p.setRefundedAt(LocalDateTime.now());
        payments.save(p);
    }

    private void review(Booking b, int rating, String comment) {
        Review r = new Review();
        r.setBookingId(b.getId());
        r.setCustomerId(b.getCustomerId());
        r.setVehicleId(b.getVehicleId());
        r.setRating((short) rating);
        r.setComment(comment);
        reviews.save(r);
    }

    private void refreshRating(Vehicle v) {
        var list = reviews.findAll().stream().filter(r -> r.getVehicleId().equals(v.getId())).toList();
        if (list.isEmpty()) return;
        double avg = list.stream().mapToInt(Review::getRating).average().orElse(0);
        v.setAverageRating(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
        v.setTotalReviews(list.size());
        vehicles.save(v);
    }

    private User user(String fullName, String email, String phone, String role) {
        User u = new User();
        u.setFullName(fullName);
        u.setEmail(email);
        u.setPhone(phone);
        u.setPasswordHash(encoder.encode("123456"));
        u.setStatus("ACTIVE");
        u.setEmailVerified(true);
        u.setRole(roles.findByName(role).orElseThrow());
        u = users.save(u);
        UserProfile p = new UserProfile();
        p.setUserId(u.getId());
        profiles.save(p);
        return u;
    }

    private Vehicle vehicle(User owner, String brand, String category, String model, String plate, String color, String transmission,
                         String fuel, int seats, int year, int mileage, long price, long deposit, String description,
                         List<String> featureNames, double lat, double lng) {
        Brand b = brands.findByNameIgnoreCase(brand).orElseThrow();
        Category c = categories.findByNameIgnoreCase(category).orElseThrow();
        Vehicle v = new Vehicle();
        v.setOwnerId(owner.getId());
        v.setBrand(b);
        v.setCategory(c);
        v.setModel(model);
        v.setLicensePlate(plate);
        v.setColor(color);
        v.setTransmission(transmission);
        v.setFuelType(fuel);
        v.setSeats((short) seats);
        v.setYear((short) year);
        v.setMileage(mileage);
        v.setPricePerDay(BigDecimal.valueOf(price));
        v.setSecurityDeposit(BigDecimal.valueOf(deposit));
        v.setDescription(description);
        v.setStatus("ACTIVE");
        v.setAverageRating(BigDecimal.ZERO);
        v.setTotalReviews(0);
        v = vehicles.save(v);

        String text = (brand + " " + model).replace(' ', '+');
        for (short i = 0; i < 2; i++) {
            VehicleImage img = new VehicleImage();
            img.setVehicleId(v.getId());
            img.setImageUrl("https://placehold.co/800x500?text=" + text + "+" + (i + 1));
            img.setPrimaryImage(i == 0);
            img.setDisplayOrder(i);
            images.save(img);
        }
        for (String f : featureNames) {
            VehicleFeature vf = new VehicleFeature();
            vf.setVehicleId(v.getId());
            vf.setFeatureName(f);
            features.save(vf);
        }
        VehicleLocation l = new VehicleLocation();
        l.setVehicleId(v.getId());
        l.setLatitude(BigDecimal.valueOf(lat));
        l.setLongitude(BigDecimal.valueOf(lng));
        l.setSpeed(BigDecimal.ZERO);
        l.setHeading(BigDecimal.ZERO);
        l.setAccuracy(BigDecimal.ZERO);
        l.setLastUpdated(LocalDateTime.now());
        locations.save(l);

        MaintenanceRecord m = new MaintenanceRecord();
        m.setVehicleId(v.getId());
        m.setMaintenanceType("Thay dầu định kỳ");
        m.setDescription("Bảo dưỡng định kỳ");
        m.setCost(BigDecimal.valueOf(500000));
        m.setPerformedAt(LocalDateTime.now().minusMonths(2));
        m.setNextDueAt(LocalDateTime.now().plusMonths(4));
        maintenance.save(m);
        return v;
    }
}
