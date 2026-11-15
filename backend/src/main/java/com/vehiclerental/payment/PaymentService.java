package com.vehiclerental.payment;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.booking.BookingService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.Ownership;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.BookingStatusHistory;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.entity.Payment;
import com.vehiclerental.entity.PaymentMethod;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.payment.dto.PaymentDtos.Earnings;
import com.vehiclerental.payment.dto.PaymentDtos.MethodDto;
import com.vehiclerental.payment.dto.PaymentDtos.PaymentDto;
import com.vehiclerental.payment.dto.PaymentDtos.Receipt;
import com.vehiclerental.repository.CouponRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.BookingStatusHistoryRepository;
import com.vehiclerental.repository.NotificationRepository;
import com.vehiclerental.repository.PaymentMethodRepository;
import com.vehiclerental.repository.PaymentRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Thanh toán (CV63). Hệ thống chưa nối cổng thanh toán thật: khách chọn phương thức, hệ thống ghi nhận giao dịch PAID ngay.
 * Quy tắc:
 *  - Chỉ người thuê được trả tiền cho đơn của mình. Đơn mới tạo ở trạng thái AWAITING_PAYMENT; trả tiền xong đơn tự thành CONFIRMED
 *    và mới tới chủ xe (chủ xe không cần chấp nhận, chỉ giao xe). Đơn cũ đã CONFIRMED / IN_PROGRESS mà chưa trả vẫn trả được.
 *  - Mỗi đơn chỉ trả một lần (không có giao dịch PAID khác).
 *  - Số tiền = tổng tiền thuê của đơn. Hoa hồng nền tảng 10%, chủ xe nhận 90%. Tiền cọc thu riêng, không nằm ở đây.
 */
@Service
public class PaymentService {

    static final BigDecimal COMMISSION_RATE = new BigDecimal("0.10");

    private final PaymentRepository payments;
    private final PaymentMethodRepository methods;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final NotificationRepository notifications;
    private final AuditService audit;
    private final UserRepository users;
    private final CouponRepository coupons;
    private final BookingStatusHistoryRepository history;

    public PaymentService(PaymentRepository payments, PaymentMethodRepository methods, BookingRepository bookings,
                          VehicleRepository vehicles, NotificationRepository notifications, AuditService audit,
                          UserRepository users, CouponRepository coupons, BookingStatusHistoryRepository history) {
        this.payments = payments;
        this.methods = methods;
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.notifications = notifications;
        this.audit = audit;
        this.users = users;
        this.coupons = coupons;
        this.history = history;
    }

    @Transactional(readOnly = true)
    public List<MethodDto> methods() {
        return methods.findByActiveTrueOrderByIdAsc().stream().map(m -> new MethodDto(m.getId(), m.getCode(), m.getName())).toList();
    }

    @Transactional
    public PaymentDto pay(UUID bookingId, String methodCode) {
        UUID me = SecurityUtils.current().id();
        Booking b = bookings.findById(bookingId).orElseThrow(() -> AppException.notFound("Booking not found"));
        if (!me.equals(b.getCustomerId())) throw AppException.forbidden("You can only pay for your own bookings");
        if (!List.of("AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS").contains(b.getStatus())) {
            throw AppException.conflict("This booking can no longer be paid (booking is currently " + b.getStatus() + ")");
        }
        if (payments.existsByBookingIdAndStatus(b.getId(), "PAID")) throw AppException.conflict("This booking has already been paid");
        PaymentMethod m = methods.findByCodeIgnoreCase(methodCode.trim())
                .filter(PaymentMethod::isActive).orElseThrow(() -> AppException.badRequest("Invalid payment method"));

        Payment p = new Payment();
        p.setBookingId(b.getId());
        p.setPaymentMethodId(m.getId());
        p.setAmount(b.getTotalAmount());
        p.setStatus("PAID");
        p.setTransactionRef("TXN-" + UUID.randomUUID().toString().replace("-", "").substring(0, 14).toUpperCase());
        p.setPaidAt(LocalDateTime.now());
        p = payments.save(p);

        // Trả tiền xong thì đơn được xác nhận luôn, chủ xe chỉ việc giao xe
        if ("AWAITING_PAYMENT".equals(b.getStatus())) {
            b.setStatus("CONFIRMED");
            bookings.save(b);
            history.save(new BookingStatusHistory(b.getId(), "CONFIRMED", me, "Payment received, booking confirmed"));
        }

        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        audit.log("PAYMENT_CREATE", "payment", p.getId(), null, Map.of("bookingId", b.getId().toString(), "amount", p.getAmount(), "method", m.getCode()));
        if (v != null) {
            Notification n = new Notification();
            n.setUserId(v.getOwnerId());
            n.setTitle("New paid booking");
            n.setMessage("Booking for " + v.getBrand().getName() + " " + v.getModel() + " from " + b.getPickupDatetime().toLocalDate() + " to " + b.getReturnDatetime().toLocalDate()
                    + " has been paid " + p.getAmount().setScale(0, RoundingMode.HALF_UP).toPlainString() + " VND. Please hand over the vehicle at pickup time.");
            n.setType("BOOKING");
            n.setRefId(b.getId().toString());
            notifications.save(n);
        }
        return toDto(p, m, v, b);
    }

    /** Lịch sử thanh toán của một đơn (khách, chủ xe hoặc admin). */
    @Transactional(readOnly = true)
    public List<PaymentDto> ofBooking(UUID bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> AppException.notFound("Booking not found"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("You are not allowed to view this booking's payment");
        return payments.findByBookingIdOrderByCreatedAtDesc(bookingId).stream().map(p -> toDto(p)).toList();
    }

    /** Lịch sử thanh toán của tôi (người thuê). */
    @Transactional(readOnly = true)
    public List<PaymentDto> mine() {
        UUID me = SecurityUtils.current().id();
        List<UUID> ids = bookings.findByCustomerIdOrderByCreatedAtDesc(me).stream().map(Booking::getId).toList();
        if (ids.isEmpty()) return List.of();
        return payments.findByBookingIds(ids).stream().map(p -> toDto(p)).toList();
    }

    /** Thu nhập của chủ xe: các giao dịch PAID của xe tôi, hoa hồng 10%, số thực nhận. */
    @Transactional(readOnly = true)
    public Earnings earnings() {
        UUID me = SecurityUtils.current().id();
        List<UUID> ids = bookings.findByOwner(me).stream().map(Booking::getId).toList();
        List<PaymentDto> list = ids.isEmpty() ? List.<PaymentDto>of()
                : payments.findByBookingIds(ids).stream().map(p -> toDto(p)).toList();
        // thực thu = số đã trả trừ phần hoàn lại
        BigDecimal total = list.stream().map(x -> x.amount().subtract(x.refundAmount())).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal commission = list.stream().map(PaymentDto::commission).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal cover = list.stream().map(PaymentDto::couponCover).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal payout = list.stream().map(PaymentDto::ownerPayout).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Earnings(total, commission, cover, payout, list.size(), list);
    }

    /** Biên lai (CV72): chỉ có khi đơn đã có giao dịch thanh toán. Khách, chủ xe hoặc admin xem được. */
    @Transactional(readOnly = true)
    public Receipt receipt(UUID bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> AppException.notFound("Booking not found"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        if (!Ownership.canAccess(b.getCustomerId(), v.getOwnerId())) throw AppException.forbidden("You are not allowed to view this receipt");
        Payment p = payments.findByBookingIdOrderByCreatedAtDesc(bookingId).stream().findFirst()
                .orElseThrow(() -> AppException.conflict("This booking is unpaid, so there is no receipt yet"));
        PaymentMethod m = methods.findById(p.getPaymentMethodId()).orElse(null);
        var customer = users.findById(b.getCustomerId()).orElse(null);
        var owner = users.findById(v.getOwnerId()).orElse(null);
        String coupon = b.getCouponId() == null ? null : coupons.findById(b.getCouponId()).map(c -> c.getCode()).orElse(null);
        return new Receipt(p.getTransactionRef(), p.getPaidAt(), b.getId(), v.getBrand().getName() + " " + v.getModel(), v.getLicensePlate(),
                customer == null ? null : customer.getFullName(), customer == null ? null : customer.getEmail(), customer == null ? null : customer.getPhone(),
                owner == null ? null : owner.getFullName(), owner == null ? null : owner.getEmail(), owner == null ? null : owner.getPhone(),
                b.getPickupDatetime(), b.getReturnDatetime(), b.getPickupLocation(), b.getReturnLocation(), b.getTotalDays(), v.getPricePerDay(),
                b.getSubtotal(), b.getDiscount(), coupon, b.getTax(), b.getTotalAmount(), p.getRefundAmount(), v.getSecurityDeposit(),
                m == null ? null : m.getName(), p.getStatus());
    }

    // ---------- helpers ----------

    public static BigDecimal commissionOf(BigDecimal amount) {
        return amount.multiply(COMMISSION_RATE).setScale(0, RoundingMode.HALF_UP);
    }

    /**
     * Cách chia tiền một giao dịch. Mã giảm giá do nền tảng chịu, không trừ vào chủ xe:
     * hoa hồng 10% và tiền chủ xe nhận đều tính trên giá gốc (chưa giảm); phần giảm là chi phí của nền tảng.
     * Lãi thực của nền tảng = hoa hồng - phần giảm giá nền tảng chịu.
     */
    public record Split(BigDecimal net, BigDecimal commission, BigDecimal couponCover, BigDecimal ownerPayout) {
        public BigDecimal platformNet() { return commission.subtract(couponCover); }
    }

    private static Split splitOf(Booking b, BigDecimal paid, BigDecimal net) {
        BigDecimal gross = net;
        if (b != null && b.getSubtotal() != null && b.getTotalAmount() != null && paid.signum() > 0) {
            BigDecimal full = b.getSubtotal().add(b.getSubtotal().multiply(BookingService.VAT).setScale(0, RoundingMode.HALF_UP));
            if (full.compareTo(b.getTotalAmount()) > 0) gross = full.multiply(net).divide(paid, 0, RoundingMode.HALF_UP); // có hoàn tiền thì chia theo tỉ lệ
        }
        BigDecimal commission = commissionOf(gross);
        return new Split(net, commission, gross.subtract(net).max(BigDecimal.ZERO), gross.subtract(commission));
    }

    /** Một giao dịch đã thanh toán (trừ phần hoàn). */
    public static Split split(Payment p, Booking b) {
        BigDecimal refund = p.getRefundAmount() == null ? BigDecimal.ZERO : p.getRefundAmount();
        return splitOf(b, p.getAmount(), p.getAmount().subtract(refund));
    }

    /** Một đơn đã trả đủ, dùng cho thống kê theo đơn. */
    public static Split splitOfPaidBooking(Booking b) {
        BigDecimal t = b.getTotalAmount() == null ? BigDecimal.ZERO : b.getTotalAmount();
        return splitOf(b, t, t);
    }

    private PaymentDto toDto(Payment p) {
        PaymentMethod m = methods.findById(p.getPaymentMethodId()).orElse(null);
        Booking b = bookings.findById(p.getBookingId()).orElse(null);
        Vehicle v = b == null ? null : vehicles.findById(b.getVehicleId()).orElse(null);
        return toDto(p, m, v, b);
    }

    private PaymentDto toDto(Payment p, PaymentMethod m, Vehicle v, Booking b) {
        Split sp = split(p, b);
        return new PaymentDto(p.getId(), p.getBookingId(), v == null ? null : v.getBrand().getName() + " " + v.getModel(),
                m == null ? null : m.getCode(), m == null ? null : m.getName(), p.getAmount(), p.getRefundAmount(), sp.commission(), sp.couponCover(), sp.ownerPayout(),
                p.getStatus(), p.getTransactionRef(), p.getPaidAt(), p.getRefundedAt(), p.getCreatedAt());
    }
}
