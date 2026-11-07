package com.vehiclerental.admin;

import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.Payment;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.payment.PaymentService;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.PaymentRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.math.BigDecimal;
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

    public AdminStatsService(UserRepository users, VehicleRepository vehicles, BookingRepository bookings, PaymentRepository payments) {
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
}
