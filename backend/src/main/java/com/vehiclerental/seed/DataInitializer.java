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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tạo dữ liệu mẫu khi chạy lần đầu (bảng users còn trống): 34 mẫu ô tô (ảnh Wikimedia Commons, xem docs/CREDITS-xe.md),
 * chủ xe/khách thuê tên đầy đủ, vài đơn đặt xe ở đủ trạng thái kèm đánh giá. Mật khẩu mọi tài khoản mẫu: 123456
 * Admin: admin.vrs2026@gmail.com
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

        User admin = user("Quản trị viên", "admin.vrs2026@gmail.com", "0900000001", "ADMIN");
        List<User> owners = List.of(
                user("Nguyễn Văn Hùng", "nguyenvanhung.chuxe@gmail.com", "0901000001", "CUSTOMER"),
                user("Trần Thị Mai", "tranthimai.chuxe@gmail.com", "0901000002", "CUSTOMER"),
                user("Lê Văn Đức", "levanduc.chuxe@gmail.com", "0901000003", "CUSTOMER"),
                user("Phạm Thị Hạnh", "phamthihanh.chuxe@gmail.com", "0901000004", "CUSTOMER"),
                user("Võ Hoàng Nam", "vohoangnam.chuxe@gmail.com", "0901000005", "CUSTOMER"),
                user("Đặng Minh Khoa", "dangminhkhoa.chuxe@gmail.com", "0901000006", "CUSTOMER"));
        User c1 = user("Phạm Quốc Bảo", "phamquocbao.khach@gmail.com", "0902000001", "CUSTOMER");
        User c2 = user("Hoàng Thị Lan", "hoangthilan.khach@gmail.com", "0902000002", "CUSTOMER");
        User c3 = user("Võ Minh Tuấn", "vominhtuan.khach@gmail.com", "0902000003", "CUSTOMER");
        User c4 = user("Đặng Thu Hà", "dangthuha.khach@gmail.com", "0902000004", "CUSTOMER");
        User c5 = user("Bùi Quang Vinh", "buiquangvinh.khach@gmail.com", "0902000005", "CUSTOMER");
        user("Ngô Thanh Tâm", "ngothanhtam.khach@gmail.com", "0902000006", "CUSTOMER");

        Map<String, Vehicle> byId = seedVehicles(owners);
        Vehicle vios = byId.get("vios"), crv = byId.get("crv"), mazda3 = byId.get("mazda3"), carnival = byId.get("carnival"),
                vf8 = byId.get("vf8"), ranger = byId.get("ranger"), exciter = byId.get("brio");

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
        String[] cmts = {"Xe sạch sẽ, chủ xe nhiệt tình.", "Xe chạy êm, đúng như mô tả.", "Giao nhận nhanh gọn, sẽ thuê lại.", "Giá hợp lý, xe đẹp.", "Chuyến đi rất thoải mái."};
        User[] cs = {c1, c2, c3, c4, c5};
        int k = 0, off = 40;
        for (String id : List.of("city", "hrv", "creta", "santafe", "elantra", "seltos", "mazda2", "cx5", "everest", "xpander", "vf5", "c-class", "glc", "bmw3", "territory", "accent")) {
            Vehicle v = byId.get(id);
            Booking bb = booking(cs[k % 5], v, now.minusDays(off), now.minusDays(off - 2), "COMPLETED", null);
            pay(bb, "BANK_TRANSFER", false);
            review(bb, 4 + (k % 2), cmts[k % cmts.length]);
            k++; off += 3;
        }
        byId.values().forEach(this::refreshRating);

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

    private static final String[] COLORS = {"Trắng", "Đen", "Bạc", "Xám", "Đỏ", "Xanh", "Nâu"};
    private static final double[][] CITIES = {{10.7769, 106.7009}, {21.0285, 105.8542}, {16.0544, 108.2022}};
    private static final String[][] ADDR = {
            {"Quận 1, TP. Hồ Chí Minh", "Quận 7, TP. Hồ Chí Minh", "TP. Thủ Đức, TP. Hồ Chí Minh"},
            {"Quận Ba Đình, Hà Nội", "Quận Cầu Giấy, Hà Nội", "Quận Hoàn Kiếm, Hà Nội"},
            {"Quận Hải Châu, Đà Nẵng", "Quận Sơn Trà, Đà Nẵng", "Quận Thanh Khê, Đà Nẵng"}};
    private static final String[] PLATE_PREFIX = {"51", "30", "43"};
    private static final String[] DESC = {
            "Xe %s đời %d, nội thất sạch sẽ, bảo dưỡng định kỳ, phù hợp đi phố và đi tỉnh.",
            "%s %d còn rất mới, vận hành êm, tiết kiệm nhiên liệu, giao nhận linh hoạt.",
            "Xe %s %d chính chủ, đầy đủ giấy tờ, bảo hiểm thân vỏ, sẵn sàng cho chuyến đi của bạn."};

    private Map<String, Vehicle> seedVehicles(List<User> owners) {
        Map<String, String[]> specs = new LinkedHashMap<>();
        for (String line : readLines("seed/vehicle-specs.tsv")) {
            if (line.isBlank() || line.startsWith("#")) continue;
            String[] p = line.split("\t");
            specs.put(p[0], p);
        }
        Map<String, Vehicle> out = new LinkedHashMap<>();
        int i = 0;
        for (String line : readLines("seed/vehicle-images.tsv")) {
            if (line.isBlank()) continue;
            String[] p = line.split("\t");
            String[] sp = specs.get(p[0]);
            if (sp == null) continue;
            List<String> urls = new java.util.ArrayList<>();
            for (int j = 3; j < p.length; j++) {
                String path = p[j].split("\\|")[0];
                int slash = path.indexOf('/', path.indexOf('/') + 1);
                String dir = path.substring(0, slash), file = path.substring(slash + 1);
                urls.add("https://upload.wikimedia.org/wikipedia/commons/thumb/" + dir + "/" + file + "/960px-" + file);
            }
            String cat = sp[1], fuel = sp[4];
            int seats = Integer.parseInt(sp[2]), year = Integer.parseInt(sp[5]);
            List<String> feats = new java.util.ArrayList<>(List.of("Bluetooth", "Camera lùi", "Cảm biến lùi", "Màn hình giải trí"));
            if ("AUTO".equals(sp[3])) feats.add("Apple CarPlay");
            if (cat.equals("SUV") || cat.equals("Luxury")) feats.add("Cửa sổ trời");
            if (seats == 7 || cat.equals("Luxury")) feats.add("Camera 360");
            if (fuel.equals("ELECTRIC")) { feats.add("Sạc nhanh"); feats.add("Cảnh báo điểm mù"); }
            if (cat.equals("MPV")) feats.add("Ghế ngả linh hoạt");
            if (cat.equals("Pickup")) feats.add("Thùng sau rộng");
            double[] city = CITIES[i % 3];
            double lat = city[0] + ((i * 37) % 100 - 50) / 1500.0, lng = city[1] + ((i * 53) % 100 - 50) / 1500.0;
            String plate = PLATE_PREFIX[i % 3] + (char) ('A' + (i % 6)) + "-" + String.format("%03d.%02d", 101 + i * 17 % 800, (i * 29) % 90 + 10);
            String name = p[1] + " " + p[2];
            Vehicle v = vehicle(owners.get(i % owners.size()), p[1], cat, p[2], plate, COLORS[i % COLORS.length], sp[3], fuel, seats, year,
                    8000 + (i * 3700) % 60000, Long.parseLong(sp[6]) * 1000, Long.parseLong(sp[7]) * 1000,
                    String.format(DESC[i % DESC.length], name, year), feats, lat, lng, urls, ADDR[i % 3][i / 3 % 3]);
            out.put(p[0], v);
            i++;
        }
        return out;
    }

    private static List<String> readLines(String resource) {
        try (var in = DataInitializer.class.getClassLoader().getResourceAsStream(resource)) {
            return new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).lines().toList();
        } catch (Exception e) {
            throw new IllegalStateException("Không đọc được " + resource, e);
        }
    }

    private Vehicle vehicle(User owner, String brand, String category, String model, String plate, String color, String transmission,
                         String fuel, int seats, int year, int mileage, long price, long deposit, String description,
                         List<String> featureNames, double lat, double lng, List<String> imageUrls, String address) {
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

        for (short i = 0; i < imageUrls.size(); i++) {
            VehicleImage img = new VehicleImage();
            img.setVehicleId(v.getId());
            img.setImageUrl(imageUrls.get(i));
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
        l.setAddress(address);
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
