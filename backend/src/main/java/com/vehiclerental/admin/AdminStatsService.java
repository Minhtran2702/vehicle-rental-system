package com.vehiclerental.admin;

import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.Payment;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.payment.PaymentService;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.PaymentRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleReportRepository;
import com.vehiclerental.entity.User;
import com.vehiclerental.repository.VehicleRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** CV63: số liệu cho trang tổng quan của admin. Dữ liệu ở quy mô đồ án nên tính trong bộ nhớ cho dễ đọc. */
@Service
public class AdminStatsService {

    public record Month(String month, long bookings, BigDecimal revenue) {}
    public record TopVehicle(UUID id, String name, long bookings, BigDecimal rating, int reviews) {}
    public record Stats(long totalUsers, long customers, long lockedUsers, long totalVehicles, long activeVehicles,
                        long totalBookings, Map<String, Long> bookingsByStatus, BigDecimal revenue, BigDecimal commission,
                        List<Month> monthly, List<TopVehicle> topVehicles) {}

    private final UserRepository users;
    private final VehicleRepository vehicles;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final VehicleReportRepository reports;

    public AdminStatsService(UserRepository users, VehicleRepository vehicles, BookingRepository bookings, PaymentRepository payments,
                             VehicleReportRepository reports) {
        this.reports = reports;
        this.users = users;
        this.vehicles = vehicles;
        this.bookings = bookings;
        this.payments = payments;
    }

    @Transactional(readOnly = true)
    public Stats stats() {
        var allUsers = users.findAll();
        long customers = allUsers.stream().filter(u -> "CUSTOMER".equals(u.getRole().getName())).count();
        long locked = allUsers.stream().filter(u -> !"ACTIVE".equals(u.getStatus())).count();

        List<Vehicle> allVehicles = vehicles.findAll();
        long activeVehicles = allVehicles.stream().filter(v -> "ACTIVE".equals(v.getStatus())).count();

        List<Booking> allBookings = bookings.findAll();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (String s : List.of("PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED")) byStatus.put(s, 0L);
        for (Booking b : allBookings) byStatus.merge(b.getStatus(), 1L, Long::sum);

        // doanh thu = tiền khách đã trả trừ phần hoàn; hoa hồng nền tảng 10% trên từng giao dịch
        BigDecimal revenue = BigDecimal.ZERO;
        BigDecimal commission = BigDecimal.ZERO;
        Map<YearMonth, BigDecimal> revenueByMonth = new HashMap<>();
        for (Payment p : payments.findAll()) {
            if (!"PAID".equals(p.getStatus()) && !"REFUNDED".equals(p.getStatus())) continue;
            BigDecimal net = p.getAmount().subtract(p.getRefundAmount() == null ? BigDecimal.ZERO : p.getRefundAmount());
            revenue = revenue.add(net);
            commission = commission.add(PaymentService.commissionOf(net));
            if (p.getPaidAt() != null) revenueByMonth.merge(YearMonth.from(p.getPaidAt()), net, BigDecimal::add);
        }

        // 6 tháng gần nhất, tháng cũ trước
        YearMonth now = YearMonth.now();
        Map<YearMonth, Long> bookingsByMonth = new HashMap<>();
        // đếm theo tháng của chuyến thuê (ngày nhận xe) để biểu đồ phản ánh đúng thời điểm sử dụng
        for (Booking b : allBookings) bookingsByMonth.merge(YearMonth.from(b.getPickupDatetime()), 1L, Long::sum);
        List<Month> monthly = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth m = now.minusMonths(i);
            monthly.add(new Month(m.toString(), bookingsByMonth.getOrDefault(m, 0L), revenueByMonth.getOrDefault(m, BigDecimal.ZERO)));
        }

        // 5 xe được đặt nhiều nhất (không tính đơn bị từ chối / huỷ)
        Map<UUID, Long> perVehicle = new HashMap<>();
        for (Booking b : allBookings) {
            if (!"REJECTED".equals(b.getStatus()) && !"CANCELLED".equals(b.getStatus())) perVehicle.merge(b.getVehicleId(), 1L, Long::sum);
        }
        Map<UUID, Vehicle> byId = new HashMap<>();
        allVehicles.forEach(v -> byId.put(v.getId(), v));
        List<TopVehicle> top = perVehicle.entrySet().stream()
                .filter(e -> byId.containsKey(e.getKey()))
                .sorted(Map.Entry.<UUID, Long>comparingByValue(Comparator.reverseOrder()))
                .limit(5)
                .map(e -> {
                    Vehicle v = byId.get(e.getKey());
                    return new TopVehicle(v.getId(), v.getBrand().getName() + " " + v.getModel(), e.getValue(),
                            v.getAverageRating() == null ? BigDecimal.ZERO : v.getAverageRating(), v.getTotalReviews() == null ? 0 : v.getTotalReviews());
                }).toList();

        return new Stats(allUsers.size(), customers, locked, allVehicles.size(), activeVehicles, allBookings.size(), byStatus,
                revenue, commission, monthly, top);
    }

    // ---------------- Insights: số liệu để admin ra quyết định ----------------
    public record Period(BigDecimal revenue, BigDecimal commission, long requests, long accepted, long rejected, long cancelled,
                         long completed, long newUsers, long newVehicles) {}
    public record VehicleRef(UUID id, String name, String owner, BigDecimal rating, int reviews) {}
    public record Attention(long openReports, long pendingBookings, long stalePendingBookings, long overdueRentals,
                            long lowRatedCount, long idleCount, List<VehicleRef> lowRated, List<VehicleRef> idle) {}
    public record CategoryRow(String name, long bookings, BigDecimal revenue) {}
    public record OwnerRow(UUID id, String name, long vehicles, long trips, BigDecimal revenue) {}
    public record Insights(Period current, Period previous, double utilization, long activeFleet, Attention attention,
                           List<CategoryRow> categories, List<OwnerRow> topOwners) {}

    private static boolean accepted(String s) {
        return "CONFIRMED".equals(s) || "IN_PROGRESS".equals(s) || "COMPLETED".equals(s);
    }

    @Transactional(readOnly = true)
    public Insights insights() {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime d30 = now.minusDays(30), d60 = now.minusDays(60), d90 = now.minusDays(90);
        List<User> allUsers = users.findAll();
        List<Vehicle> allVehicles = vehicles.findAll();
        List<Booking> allBookings = bookings.findAll();
        List<Payment> allPayments = payments.findAll();
        Map<UUID, Booking> bookingById = new HashMap<>();
        allBookings.forEach(b -> bookingById.put(b.getId(), b));
        Map<UUID, Vehicle> vehicleById = new HashMap<>();
        allVehicles.forEach(v -> vehicleById.put(v.getId(), v));
        Map<UUID, String> ownerName = new HashMap<>();
        allUsers.forEach(u -> ownerName.put(u.getId(), u.getFullName()));

        Period cur = period(d30, now, allUsers, allVehicles, allBookings, allPayments, bookingById);
        Period prev = period(d60, d30, allUsers, allVehicles, allBookings, allPayments, bookingById);

        // tỉ lệ lấp đầy: số ngày xe thực sự được thuê / (số xe đang cho thuê x 30 ngày)
        long activeFleet = allVehicles.stream().filter(v -> "ACTIVE".equals(v.getStatus())).count();
        double rentedDays = 0;
        for (Booking b : allBookings) {
            if (!accepted(b.getStatus())) continue;
            LocalDateTime a = b.getPickupDatetime().isAfter(d30) ? b.getPickupDatetime() : d30;
            LocalDateTime z = b.getReturnDatetime().isBefore(now) ? b.getReturnDatetime() : now;
            if (z.isAfter(a)) rentedDays += Duration.between(a, z).toMinutes() / 1440.0;
        }
        double utilization = activeFleet == 0 ? 0 : Math.min(1.0, rentedDays / (activeFleet * 30.0));

        // cần xử lý
        long openReports = reports.findAll().stream().filter(r -> "PENDING".equals(r.getStatus())).count();
        long pending = allBookings.stream().filter(b -> "PENDING".equals(b.getStatus())).count();
        long stale = allBookings.stream().filter(b -> "PENDING".equals(b.getStatus()) && b.getCreatedAt() != null
                && b.getCreatedAt().isBefore(now.minusHours(24))).count();
        long overdue = allBookings.stream().filter(b -> "IN_PROGRESS".equals(b.getStatus()) && b.getReturnDatetime().isBefore(now)).count();

        Map<UUID, LocalDateTime> lastRented = new HashMap<>();
        for (Booking b : allBookings) if (accepted(b.getStatus())) lastRented.merge(b.getVehicleId(), b.getPickupDatetime(), (x, y) -> x.isAfter(y) ? x : y);
        List<VehicleRef> lowRated = allVehicles.stream()
                .filter(v -> v.getTotalReviews() != null && v.getTotalReviews() >= 2 && v.getAverageRating() != null
                        && v.getAverageRating().compareTo(new BigDecimal("3.5")) < 0)
                .sorted(Comparator.comparing(Vehicle::getAverageRating)).map(v -> ref(v, ownerName)).toList();
        List<VehicleRef> idle = allVehicles.stream()
                .filter(v -> "ACTIVE".equals(v.getStatus()) && v.getCreatedAt() != null && v.getCreatedAt().isBefore(now.minusDays(60))
                        && (lastRented.get(v.getId()) == null || lastRented.get(v.getId()).isBefore(now.minusDays(60))))
                .map(v -> ref(v, ownerName)).toList();
        Attention attention = new Attention(openReports, pending, stale, overdue, lowRated.size(), idle.size(),
                lowRated.stream().limit(5).toList(), idle.stream().limit(5).toList());

        // doanh thu 90 ngày theo loại xe và theo chủ xe
        Map<String, long[]> catCount = new HashMap<>();
        Map<String, BigDecimal> catRev = new HashMap<>();
        Map<UUID, BigDecimal> ownerRev = new HashMap<>();
        Map<UUID, Long> ownerTrips = new HashMap<>();
        for (Booking b : allBookings) {
            Vehicle v = vehicleById.get(b.getVehicleId());
            if (v == null || !accepted(b.getStatus()) || b.getPickupDatetime().isBefore(d90)) continue;
            catCount.computeIfAbsent(v.getCategory().getName(), k -> new long[1])[0]++;
            ownerTrips.merge(v.getOwnerId(), 1L, Long::sum);
        }
        for (Payment p : allPayments) {
            if (!"PAID".equals(p.getStatus()) && !"REFUNDED".equals(p.getStatus())) continue;
            if (p.getPaidAt() == null || p.getPaidAt().isBefore(d90)) continue;
            Booking b = bookingById.get(p.getBookingId());
            Vehicle v = b == null ? null : vehicleById.get(b.getVehicleId());
            if (v == null) continue;
            BigDecimal net = p.getAmount().subtract(p.getRefundAmount() == null ? BigDecimal.ZERO : p.getRefundAmount());
            catRev.merge(v.getCategory().getName(), net, BigDecimal::add);
            ownerRev.merge(v.getOwnerId(), net, BigDecimal::add);
        }
        List<CategoryRow> categories = new ArrayList<>();
        for (String name : catCount.keySet()) categories.add(new CategoryRow(name, catCount.get(name)[0], catRev.getOrDefault(name, BigDecimal.ZERO)));
        categories.sort(Comparator.comparing(CategoryRow::revenue).reversed());
        Map<UUID, Long> ownerVehicles = new HashMap<>();
        allVehicles.forEach(v -> ownerVehicles.merge(v.getOwnerId(), 1L, Long::sum));
        List<OwnerRow> topOwners = ownerRev.entrySet().stream()
                .sorted(Map.Entry.<UUID, BigDecimal>comparingByValue(Comparator.reverseOrder())).limit(5)
                .map(e -> new OwnerRow(e.getKey(), ownerName.getOrDefault(e.getKey(), "?"), ownerVehicles.getOrDefault(e.getKey(), 0L),
                        ownerTrips.getOrDefault(e.getKey(), 0L), e.getValue())).toList();
        return new Insights(cur, prev, utilization, activeFleet, attention, categories, topOwners);
    }

    private static VehicleRef ref(Vehicle v, Map<UUID, String> ownerName) {
        return new VehicleRef(v.getId(), v.getBrand().getName() + " " + v.getModel(), ownerName.getOrDefault(v.getOwnerId(), "?"),
                v.getAverageRating() == null ? BigDecimal.ZERO : v.getAverageRating(), v.getTotalReviews() == null ? 0 : v.getTotalReviews());
    }

    private Period period(LocalDateTime from, LocalDateTime to, List<User> allUsers, List<Vehicle> allVehicles, List<Booking> allBookings,
                          List<Payment> allPayments, Map<UUID, Booking> bookingById) {
        BigDecimal revenue = BigDecimal.ZERO, commission = BigDecimal.ZERO;
        for (Payment p : allPayments) {
            if (!"PAID".equals(p.getStatus()) && !"REFUNDED".equals(p.getStatus())) continue;
            if (p.getPaidAt() == null || p.getPaidAt().isBefore(from) || !p.getPaidAt().isBefore(to)) continue;
            BigDecimal net = p.getAmount().subtract(p.getRefundAmount() == null ? BigDecimal.ZERO : p.getRefundAmount());
            revenue = revenue.add(net);
            commission = commission.add(PaymentService.commissionOf(net));
        }
        long requests = 0, acc = 0, rej = 0, can = 0, done = 0;
        for (Booking b : allBookings) {
            LocalDateTime t = b.getPickupDatetime();
            if (t.isBefore(from) || !t.isBefore(to)) continue;
            requests++;
            if (accepted(b.getStatus())) acc++;
            if ("REJECTED".equals(b.getStatus())) rej++;
            if ("CANCELLED".equals(b.getStatus())) can++;
            if ("COMPLETED".equals(b.getStatus())) done++;
        }
        long nu = allUsers.stream().filter(u -> u.getCreatedAt() != null && !u.getCreatedAt().isBefore(from) && u.getCreatedAt().isBefore(to)).count();
        long nv = allVehicles.stream().filter(v -> v.getCreatedAt() != null && !v.getCreatedAt().isBefore(from) && v.getCreatedAt().isBefore(to)).count();
        return new Period(revenue, commission, requests, acc, rej, can, done, nu, nv);
    }
}
