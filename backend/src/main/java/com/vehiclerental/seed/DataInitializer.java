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
 * Tạo dữ liệu mẫu khi chạy lần đầu (bảng users còn trống): 34 mẫu ô tô (84 xe) (ảnh Wikimedia Commons, xem docs/CREDITS-xe.md),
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
    private final com.vehiclerental.repository.NotificationRepository notifications;
    private final Map<java.util.UUID, String> vehicleAddress = new java.util.HashMap<>();

    public DataInitializer(UserRepository users, RoleRepository roles, UserProfileRepository profiles, BrandRepository brands,
                           CategoryRepository categories, VehicleRepository vehicles, VehicleImageRepository images,
                           VehicleFeatureRepository features, VehicleLocationRepository locations,
                           MaintenanceRecordRepository maintenance, PasswordEncoder encoder, BookingRepository bookings,
                           BookingStatusHistoryRepository history, PaymentRepository payments,
                           PaymentMethodRepository paymentMethods, ReviewRepository reviews,
                           com.vehiclerental.repository.CouponRepository coupons,
                           com.vehiclerental.repository.NotificationRepository notifications) {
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
        this.notifications = notifications;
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
        Booking b4 = booking(c1, carnival, now.plusDays(5), now.plusDays(7), "CONFIRMED", null);
        notify(c1, "Chủ xe đã xác nhận đơn", "Đơn thuê Kia Carnival của bạn đã được chủ xe xác nhận, hãy thanh toán để giữ xe.", b4);
        // Chờ chủ xe duyệt (để thử chấp nhận / từ chối)
        Booking b5 = booking(c2, vf8, now.plusDays(9), now.plusDays(11), "PENDING", "SAVE100K");
        notify(users.findById(vf8.getOwnerId()).orElseThrow(), "Có yêu cầu đặt xe mới", "Xe VinFast VF 8 vừa có yêu cầu đặt từ khách Hoàng Thị Lan.", b5);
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
        int extra = 0;
        for (var e : byId.entrySet()) {
            if (!e.getKey().contains("#") || extra >= 14) continue;
            Booking bb = booking(cs[extra % 5], e.getValue(), now.minusDays(off), now.minusDays(off - 3), "COMPLETED", null);
            pay(bb, "MOMO", false);
            review(bb, 4 + (extra % 2), cmts[(extra + 2) % cmts.length]);
            extra++; off += 4;
        }
        byId.values().forEach(this::refreshRating);

        log.info("Đã tạo {} user, {} xe mẫu (mật khẩu 123456). Admin: {}", users.count(), vehicles.count(), admin.getEmail());
    }

    public Booking booking(User customer, Vehicle v, LocalDateTime from, LocalDateTime to, String status, String couponCode) {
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
        String where = vehicleAddress.get(v.getId());
        if (where == null) where = locations.findByVehicleId(v.getId()).map(com.vehiclerental.entity.VehicleLocation::getAddress).orElse("TP. Hồ Chí Minh");
        b.setPickupLocation(where);
        b.setReturnLocation(where);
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

    private void notify(User to, String title, String message, Booking b) {
        com.vehiclerental.entity.Notification n = new com.vehiclerental.entity.Notification();
        n.setUserId(to.getId());
        n.setTitle(title);
        n.setMessage(message);
        n.setType("BOOKING");
        n.setRefId(b.getId().toString());
        notifications.save(n);
    }

    public void pay(Booking b, String methodCode, boolean refunded) {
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

    public void review(Booking b, int rating, String comment) {
        Review r = new Review();
        r.setBookingId(b.getId());
        r.setCustomerId(b.getCustomerId());
        r.setVehicleId(b.getVehicleId());
        r.setRating((short) rating);
        r.setComment(comment);
        reviews.save(r);
    }

    public void refreshRating(Vehicle v) {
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

    private static final String[] COLORS = {"Trắng", "Đen", "Bạc", "Xám", "Đỏ", "Xanh", "Nâu", "Cam"};
    // Khu vực nhận xe: {tên quận, vĩ độ, kinh độ}. Mỗi chủ xe hoạt động ở một thành phố nên xe của họ cùng thành phố.
    private static final String[][][] AREAS = {
            {{"Quận 1, TP. Hồ Chí Minh", "10.7769", "106.7009"}, {"Quận 3, TP. Hồ Chí Minh", "10.7843", "106.6844"}, {"Quận 7, TP. Hồ Chí Minh", "10.7340", "106.7220"},
                    {"Quận Bình Thạnh, TP. Hồ Chí Minh", "10.8106", "106.7091"}, {"TP. Thủ Đức, TP. Hồ Chí Minh", "10.8494", "106.7537"}, {"Quận Tân Bình, TP. Hồ Chí Minh", "10.8014", "106.6526"}},
            {{"Quận Ba Đình, Hà Nội", "21.0340", "105.8190"}, {"Quận Cầu Giấy, Hà Nội", "21.0333", "105.7940"}, {"Quận Hoàn Kiếm, Hà Nội", "21.0285", "105.8542"},
                    {"Quận Đống Đa, Hà Nội", "21.0180", "105.8290"}, {"Quận Nam Từ Liêm, Hà Nội", "21.0122", "105.7600"}},
            {{"Quận Hải Châu, Đà Nẵng", "16.0471", "108.2208"}, {"Quận Sơn Trà, Đà Nẵng", "16.0838", "108.2400"}, {"Quận Thanh Khê, Đà Nẵng", "16.0678", "108.1900"},
                    {"Quận Ngũ Hành Sơn, Đà Nẵng", "16.0010", "108.2590"}}};
    private static final int[] OWNER_CITY = {0, 0, 0, 1, 1, 2};   // 3 chủ xe ở TP.HCM, 2 ở Hà Nội, 1 ở Đà Nẵng
    private static final String[] PLATE = {"51", "30", "43"};
    // Xe phổ biến, có thêm một đời/ màu khác nữa trong danh sách
    private static final List<String> POPULAR = List.of("vios", "city", "accent", "creta", "cx5", "xpander", "grand-i10", "morning", "brio",
            "vf5", "ertiga", "corolla-cross", "mazda2", "seltos", "hrv", "crv");
    private static final String[] DESC = {
            "Xe %s đời %d, nội thất sạch sẽ, bảo dưỡng định kỳ, phù hợp đi phố và đi tỉnh.",
            "%s %d còn rất mới, vận hành êm, tiết kiệm nhiên liệu, giao nhận linh hoạt.",
            "Xe %s %d chính chủ, đầy đủ giấy tờ, bảo hiểm thân vỏ, sẵn sàng cho chuyến đi của bạn.",
            "%s %d được chủ xe chăm sóc kỹ, máy lạnh mát, ghế sạch, giao xe đúng giờ.",
            "Xe %s %d phù hợp đi gia đình và công tác, có hỗ trợ giao nhận tận nơi trong khu vực."};

    /** Tạo xe: mỗi mẫu một chiếc, rồi thêm 50 chiếc nữa (đời, màu, giá, khu vực khác nhau; ảnh đổi thứ tự để ảnh bìa khác nhau). */
    private Map<String, Vehicle> seedVehicles(List<User> owners) {
        Map<String, String[]> specs = new LinkedHashMap<>();
        for (String line : readLines("seed/vehicle-specs.tsv")) {
            if (line.isBlank() || line.startsWith("#")) continue;
            String[] p = line.split("\t");
            specs.put(p[0], p);
        }
        List<String[]> models = new java.util.ArrayList<>();
        for (String line : readLines("seed/vehicle-images.tsv")) {
            if (line.isBlank()) continue;
            String[] p = line.split("\t");
            if (specs.containsKey(p[0])) models.add(p);
        }
        List<String[]> plan = new java.util.ArrayList<>(models);                    // 1 chiếc mỗi mẫu
        for (int k = 0; k < 50; k++) {                                              // +50 chiếc
            String id = k < models.size() ? models.get((k * 5 + 3) % models.size())[0] : POPULAR.get((k - models.size()) % POPULAR.size());
            plan.add(models.stream().filter(m -> m[0].equals(id)).findFirst().orElseThrow());
        }
        Map<String, Vehicle> out = new LinkedHashMap<>();
        Map<String, Integer> seen = new java.util.HashMap<>();
        int n = 0;
        for (String[] p : plan) {
            int unit = seen.merge(p[0], 1, Integer::sum) - 1;                       // 0 = chiếc đầu của mẫu này
            String[] sp = specs.get(p[0]);
            List<String> urls = new java.util.ArrayList<>();
            for (int j = 3; j < p.length; j++) {
                String path = p[j].split("\\|")[0];
                int slash = path.indexOf('/', path.indexOf('/') + 1);
                String dir = path.substring(0, slash), file = path.substring(slash + 1);
                urls.add("https://upload.wikimedia.org/wikipedia/commons/thumb/" + dir + "/" + file + "/960px-" + file);
            }
            java.util.Collections.rotate(urls, -unit);                              // chiếc sau có ảnh bìa khác
            String cat = sp[1], fuel = sp[4];
            int seats = Integer.parseInt(sp[2]);
            int year = Math.max(2018, Integer.parseInt(sp[5]) - unit * (1 + n % 2));
            long price = Long.parseLong(sp[6]) * 1000;
            if (unit > 0) price = Math.round(price * (0.88 + (n % 4) * 0.04) / 10000.0) * 10000L;
            List<String> feats = new java.util.ArrayList<>(List.of("Bluetooth", "Camera lùi", "Cảm biến lùi", "Màn hình giải trí"));
            if ("AUTO".equals(sp[3])) feats.add("Apple CarPlay");
            if (cat.equals("SUV") || cat.equals("Luxury")) feats.add("Cửa sổ trời");
            if (seats == 7 || cat.equals("Luxury")) feats.add("Camera 360");
            if (fuel.equals("ELECTRIC")) { feats.add("Sạc nhanh"); feats.add("Cảnh báo điểm mù"); }
            if (cat.equals("MPV")) feats.add("Ghế ngả linh hoạt");
            if (cat.equals("Pickup")) feats.add("Thùng sau rộng");
            if (n % 3 == 0) feats.add("Giao xe tận nơi");
            int oi = n % owners.size(), city = OWNER_CITY[oi];
            String[][] areas = AREAS[city];
            String[] area = areas[(n / owners.size() + oi) % areas.length];
            double lat = Double.parseDouble(area[1]) + ((n * 37) % 20 - 10) / 5000.0, lng = Double.parseDouble(area[2]) + ((n * 53) % 20 - 10) / 5000.0;
            String plate = PLATE[city] + (char) ('A' + (n * 7 % 8)) + "-" + String.format("%03d.%02d", 100 + (n * 37 + 11) % 900, 10 + (n * 13) % 90);
            Vehicle v = vehicle(owners.get(oi), p[1], cat, p[2], plate, COLORS[(n * 3 + unit) % COLORS.length], sp[3], fuel, seats, year,
                    (2026 - year) * (9000 + (n * 1300) % 6000) + 2000 + (n * 700) % 5000, price, Math.round(price * 0.5 / 50000.0) * 50000L,
                    String.format(DESC[n % DESC.length], p[1] + " " + p[2], year), feats, lat, lng, urls, area[0]);
            out.put(unit == 0 ? p[0] : p[0] + "#" + unit, v);
            n++;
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
        vehicleAddress.put(v.getId(), address);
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
