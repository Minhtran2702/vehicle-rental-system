package com.vehiclerental.payment;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.Ownership;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Booking;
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
 *  - Chỉ người thuê được trả tiền cho đơn của mình, đơn phải đã được chủ xe chấp nhận (CONFIRMED) hoặc đang thuê (IN_PROGRESS).
 *  - Mỗi đơn chỉ trả một lần (không có giao dịch PAID khác).
 *  - Số tiền = tổng tiền thuê của đơn. Hoa hồng nền tảng 10%, chủ xe nhận 90%. Tiền cọc thu riêng, không nằm ở đây.
 */
@Service
public class PaymentService {

    /** Tỉ lệ hoa hồng (0.10 = 10%), admin chỉnh được ở mục Cài đặt. */
    static volatile BigDecimal COMMISSION_RATE = new BigDecimal("0.10");

    public static void setCommissionRate(BigDecimal rate) { COMMISSION_RATE = rate; }

    private final PaymentRepository payments;
    private final PaymentMethodRepository methods;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final NotificationRepository notifications;
    private final AuditService audit;
    private final UserRepository users;
    private final CouponRepository coupons;

    public PaymentService(PaymentRepository payments, PaymentMethodRepository methods, BookingRepository bookings,
                          VehicleRepository vehicles, NotificationRepository notifications, AuditService audit,
                          UserRepository users, CouponRepository coupons) {
        this.payments = payments;
        this.methods = methods;
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.notifications = notifications;
        this.audit = audit;
        this.users = users;
        this.coupons = coupons;
    }

    @Transactional(readOnly = true)
    public List<MethodDto> methods() {
        return methods.findByActiveTrueOrderByIdAsc().stream().map(m -> new MethodDto(m.getId(), m.getCode(), m.getName())).toList();
    }

    @Transactional
    public PaymentDto pay(UUID bookingId, String methodCode) {
        UUID me = SecurityUtils.current().id();
        Booking b = bookings.findById(bookingId).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        if (!me.equals(b.getCustomerId())) throw AppException.forbidden("Bạn chỉ được thanh toán đơn của chính mình");
        if (!List.of("CONFIRMED", "IN_PROGRESS").contains(b.getStatus())) {
            throw AppException.conflict("Chỉ thanh toán được khi chủ xe đã chấp nhận đơn (đơn đang " + b.getStatus() + ")");
        }
        if (payments.existsByBookingIdAndStatus(b.getId(), "PAID")) throw AppException.conflict("Đơn này đã được thanh toán");
        PaymentMethod m = methods.findByCodeIgnoreCase(methodCode.trim())
                .filter(PaymentMethod::isActive).orElseThrow(() -> AppException.badRequest("Phương thức thanh toán không hợp lệ"));

        Payment p = new Payment();
        p.setBookingId(b.getId());
        p.setPaymentMethodId(m.getId());
        p.setAmount(b.getTotalAmount());
        p.setStatus("PAID");
        p.setTransactionRef("TXN-" + UUID.randomUUID().toString().replace("-", "").substring(0, 14).toUpperCase());
        p.setPaidAt(LocalDateTime.now());
        p = payments.save(p);

        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        audit.log("PAYMENT_CREATE", "payment", p.getId(), null, Map.of("bookingId", b.getId().toString(), "amount", p.getAmount(), "method", m.getCode()));
        if (v != null) {
            Notification n = new Notification();
            n.setUserId(v.getOwnerId());
            n.setTitle("Khách đã thanh toán");
            n.setMessage("Đơn xe " + v.getBrand().getName() + " " + v.getModel() + " đã được thanh toán " + p.getAmount().setScale(0, RoundingMode.HALF_UP).toPlainString() + " đ.");
            n.setType("PAYMENT");
            n.setRefId(b.getId().toString());
            notifications.save(n);
        }
        return toDto(p, m, v);
    }

    /** Lịch sử thanh toán của một đơn (khách, chủ xe hoặc admin). */
    @Transactional(readOnly = true)
    public List<PaymentDto> ofBooking(UUID bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("Bạn không có quyền xem thanh toán của đơn này");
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
        return new Earnings(total, commission, total.subtract(commission), list.size(), list);
    }

    /** Biên lai (CV72): chỉ có khi đơn đã có giao dịch thanh toán. Khách, chủ xe hoặc admin xem được. */
    @Transactional(readOnly = true)
    public Receipt receipt(UUID bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        if (!Ownership.canAccess(b.getCustomerId(), v.getOwnerId())) throw AppException.forbidden("Bạn không có quyền xem biên lai này");
        Payment p = payments.findByBookingIdOrderByCreatedAtDesc(bookingId).stream().findFirst()
                .orElseThrow(() -> AppException.conflict("Đơn này chưa thanh toán nên chưa có biên lai"));
        PaymentMethod m = methods.findById(p.getPaymentMethodId()).orElse(null);
        var customer = users.findById(b.getCustomerId()).orElse(null);
        var owner = users.findById(v.getOwnerId()).orElse(null);
        String coupon = b.getCouponId() == null ? null : coupons.findById(b.getCouponId()).map(c -> c.getCode()).orElse(null);
        return new Receipt(p.getTransactionRef(), p.getPaidAt(), b.getId(), v.getBrand().getName() + " " + v.getModel(), v.getLicensePlate(),
                customer == null ? null : customer.getFullName(), customer == null ? null : customer.getEmail(), owner == null ? null : owner.getFullName(),
                b.getPickupDatetime(), b.getReturnDatetime(), b.getPickupLocation(), b.getReturnLocation(), b.getTotalDays(), v.getPricePerDay(),
                b.getSubtotal(), b.getDiscount(), coupon, b.getTax(), b.getTotalAmount(), p.getRefundAmount(), v.getSecurityDeposit(),
                m == null ? null : m.getName(), p.getStatus());
    }

    // ---------- helpers ----------

    public static BigDecimal commissionOf(BigDecimal amount) {
        return amount.multiply(COMMISSION_RATE).setScale(0, RoundingMode.HALF_UP);
    }

    private PaymentDto toDto(Payment p) {
        PaymentMethod m = methods.findById(p.getPaymentMethodId()).orElse(null);
        Booking b = bookings.findById(p.getBookingId()).orElse(null);
        Vehicle v = b == null ? null : vehicles.findById(b.getVehicleId()).orElse(null);
        return toDto(p, m, v);
    }

    private PaymentDto toDto(Payment p, PaymentMethod m, Vehicle v) {
        BigDecimal net = p.getAmount().subtract(p.getRefundAmount()); // số tiền thực thu sau khi hoàn
        BigDecimal commission = commissionOf(net);
        return new PaymentDto(p.getId(), p.getBookingId(), v == null ? null : v.getBrand().getName() + " " + v.getModel(),
                m == null ? null : m.getCode(), m == null ? null : m.getName(), p.getAmount(), p.getRefundAmount(), commission, net.subtract(commission),
                p.getStatus(), p.getTransactionRef(), p.getPaidAt(), p.getRefundedAt(), p.getCreatedAt());
    }
}
