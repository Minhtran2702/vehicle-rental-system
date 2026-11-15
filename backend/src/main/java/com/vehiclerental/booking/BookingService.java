package com.vehiclerental.booking;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.booking.dto.BookingDtos.Availability;
import com.vehiclerental.booking.dto.BookingDtos.BookingDto;
import com.vehiclerental.booking.dto.BookingDtos.BusyPeriod;
import com.vehiclerental.booking.dto.BookingDtos.CancelPreview;
import com.vehiclerental.booking.dto.BookingDtos.CreateBookingRequest;
import com.vehiclerental.booking.dto.BookingDtos.Quote;
import com.vehiclerental.booking.dto.BookingDtos.QuoteRequest;
import com.vehiclerental.booking.dto.BookingDtos.StatusHistoryDto;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.Ownership;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.BookingStatusHistory;
import com.vehiclerental.entity.Coupon;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.entity.Payment;
import com.vehiclerental.repository.PaymentRepository;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.entity.VehicleImage;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.BookingStatusHistoryRepository;
import com.vehiclerental.repository.CouponRepository;
import com.vehiclerental.repository.NotificationRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleImageRepository;
import com.vehiclerental.repository.VehicleRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Đặt xe: kiểm tra xe trống (CV50), tính giá + coupon (CV54), tạo đơn + xem đơn của mình (CV58).
 * Quy tắc:
 *  - Chỉ đặt được xe ACTIVE (không đặt xe INACTIVE / MAINTENANCE) và không đặt xe của chính mình.
 *  - Đơn PENDING / CONFIRMED / IN_PROGRESS giữ chỗ; hai đơn giữ chỗ không được chồng giờ nhau.
 *  - Số ngày = làm tròn lên theo mỗi 24 giờ (tối thiểu 1). Thuế VAT 10% tính trên (tạm tính - giảm giá).
 *  - Tiền cọc của xe hiển thị riêng, không cộng vào tổng tiền thuê.
 */
@Service
public class BookingService {

    /** Các trạng thái đang giữ xe. */
    /** Khoảng nghỉ tối thiểu giữa hai đơn của cùng một xe. */
    static final long TURNAROUND_HOURS = 1;
    static final List<String> HOLDING = List.of("AWAITING_PAYMENT", "PENDING", "CONFIRMED", "IN_PROGRESS");
    /** Đơn chưa thanh toán quá số phút này thì tự huỷ, nhả xe và mã giảm giá. */
    static final int PAYMENT_TIMEOUT_MINUTES = 15;
    public static final BigDecimal VAT = new BigDecimal("0.10");

    private final BookingRepository bookings;
    private final BookingStatusHistoryRepository history;
    private final VehicleRepository vehicles;
    private final VehicleImageRepository images;
    private final CouponRepository coupons;
    private final NotificationRepository notifications;
    private final UserRepository users;
    private final AuditService audit;
    private final PaymentRepository payments;

    public BookingService(BookingRepository bookings, BookingStatusHistoryRepository history, VehicleRepository vehicles,
                          VehicleImageRepository images, CouponRepository coupons, NotificationRepository notifications,
                          UserRepository users, AuditService audit, PaymentRepository payments) {
        this.bookings = bookings;
        this.history = history;
        this.vehicles = vehicles;
        this.images = images;
        this.coupons = coupons;
        this.notifications = notifications;
        this.users = users;
        this.audit = audit;
        this.payments = payments;
    }

    // ---------- CV50: kiểm tra xe trống ----------

    @Transactional(readOnly = true)
    public Availability availability(UUID vehicleId, LocalDateTime from, LocalDateTime to) {
        Vehicle v = vehicles.findById(vehicleId).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        List<BusyPeriod> busy = bookings.findBusy(vehicleId, HOLDING, LocalDateTime.now()).stream()
                .map(b -> new BusyPeriod(b.getPickupDatetime(), b.getReturnDatetime())).toList();
        String reason = unavailableReason(v, from, to, null);
        return new Availability(reason == null, reason, busy);
    }

    /** null nếu đặt được, ngược lại là lý do. `me` != null thì kiểm tra thêm "xe của chính mình". */
    private String unavailableReason(Vehicle v, LocalDateTime from, LocalDateTime to, UUID me) {
        if ("MAINTENANCE".equals(v.getStatus())) return "Vehicle is under maintenance";
        if (!"ACTIVE".equals(v.getStatus())) return "Vehicle is not available for rent";
        if (me != null && me.equals(v.getOwnerId())) return "You cannot rent your own vehicle";
        if (from != null && to != null) {
            if (!to.isAfter(from)) return "Return time must be after pickup time";
            if (from.isBefore(LocalDateTime.now())) return "Pickup time must be in the future";
            // Chừa 1 giờ trước và sau mỗi đơn để chủ xe nhận lại và chuẩn bị xe
            if (bookings.existsOverlap(v.getId(), HOLDING, from.minusHours(TURNAROUND_HOURS), to.plusHours(TURNAROUND_HOURS)))
                return "This vehicle is booked around this time. Leave at least " + TURNAROUND_HOURS + " hour between two bookings";
        }
        return null;
    }

    // ---------- CV54: tính giá + coupon ----------

    @Transactional(readOnly = true)
    public Quote quote(QuoteRequest req) {
        Vehicle v = vehicles.findById(req.vehicleId()).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        return price(v, req.pickupDatetime(), req.returnDatetime(), req.couponCode()).quote;
    }

    private record Priced(Quote quote, Coupon coupon) {}

    private Priced price(Vehicle v, LocalDateTime from, LocalDateTime to, String couponCode) {
        if (!to.isAfter(from)) throw AppException.badRequest("Return time must be after pickup time");
        long minutes = Duration.between(from, to).toMinutes();
        // tinh theo nua ngay: toi 12 tieng = 0.5 ngay, 24 tieng = 1 ngay, 36 tieng = 1.5 ngay (lam tron len theo moi 12 tieng)
        long halfDays = Math.max(1, (minutes + 719) / 720);
        BigDecimal days = BigDecimal.valueOf(halfDays).divide(BigDecimal.valueOf(2), 1, RoundingMode.UNNECESSARY);
        BigDecimal subtotal = v.getPricePerDay().multiply(days).setScale(0, RoundingMode.HALF_UP);

        Coupon coupon = null;
        BigDecimal discount = BigDecimal.ZERO;
        String couponNote = null;
        if (couponCode != null && !couponCode.isBlank()) {
            Coupon found = coupons.findByCodeIgnoreCase(couponCode.trim()).orElse(null);
            if (found == null) {
                couponNote = "Coupon does not exist";
            } else {
                try {
                    discount = discountOf(found, subtotal);
                    coupon = found;
                } catch (AppException ex) {
                    // Mã không đủ điều kiện: chỉ không giảm giá, đơn vẫn đặt được bình thường
                    couponNote = ex.getMessage();
                }
            }
        }
        BigDecimal tax = subtotal.subtract(discount).multiply(VAT).setScale(0, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.subtract(discount).add(tax);
        Quote q = new Quote(v.getId(), vehicleName(v), primaryImage(v), v.getPricePerDay(), days, subtotal, coupon == null ? null : coupon.getCode(),
                discount, tax, total, v.getSecurityDeposit(), couponNote);
        return new Priced(q, coupon);
    }

    private BigDecimal discountOf(Coupon c, BigDecimal subtotal) {
        LocalDateTime now = LocalDateTime.now();
        if (!c.isActive()) throw AppException.badRequest("Coupon is no longer valid");
        if (now.isBefore(c.getValidFrom()) || now.isAfter(c.getValidTo())) throw AppException.badRequest("Coupon has expired or is not yet valid");
        if (c.getUsedCount() >= c.getUsageLimit()) throw AppException.badRequest("Coupon has no uses left");
        if (subtotal.compareTo(c.getMinOrderAmount()) < 0) {
            throw AppException.badRequest("Minimum order " + c.getMinOrderAmount().setScale(0, RoundingMode.HALF_UP).toPlainString() + " VND to use this code");
        }
        BigDecimal d;
        if ("PERCENT".equals(c.getDiscountType())) {
            d = subtotal.multiply(c.getDiscountValue()).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
            if (c.getMaxDiscount() != null && d.compareTo(c.getMaxDiscount()) > 0) d = c.getMaxDiscount();
        } else {
            d = c.getDiscountValue();
        }
        return d.min(subtotal).setScale(0, RoundingMode.HALF_UP);
    }

    // ---------- CV58: tạo đơn, xem đơn của mình ----------

    @Transactional
    public BookingDto create(CreateBookingRequest req) {
        UUID me = SecurityUtils.current().id();
        // khoá dòng xe để hai người không đặt trùng cùng lúc
        Vehicle v = vehicles.lockById(req.vehicleId()).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        String reason = unavailableReason(v, req.pickupDatetime(), req.returnDatetime(), me);
        if (reason != null) throw AppException.conflict(reason);

        Priced p = price(v, req.pickupDatetime(), req.returnDatetime(), req.couponCode());
        Booking b = new Booking();
        b.setCustomerId(me);
        b.setVehicleId(v.getId());
        b.setPickupDatetime(req.pickupDatetime());
        b.setReturnDatetime(req.returnDatetime());
        b.setPickupLocation(orDefault(req.pickupLocation(), "Pickup at the owner's location"));
        b.setReturnLocation(orDefault(req.returnLocation(), "Return at the owner's location"));
        b.setTotalDays(p.quote.totalDays());
        b.setSubtotal(p.quote.subtotal());
        b.setDiscount(p.quote.discount());
        b.setTax(p.quote.tax());
        b.setTotalAmount(p.quote.totalAmount());
        b.setStatus("AWAITING_PAYMENT"); // khách thanh toán xong đơn mới thành CONFIRMED và tới chủ xe
        if (p.coupon != null) {
            b.setCouponId(p.coupon.getId());
            p.coupon.setUsedCount(p.coupon.getUsedCount() + 1);
            coupons.save(p.coupon);
        }
        b = bookings.save(b);
        history.save(new BookingStatusHistory(b.getId(), "AWAITING_PAYMENT", me, "Booking created, waiting for payment"));

        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("vehicleId", v.getId().toString());
        snap.put("total", b.getTotalAmount());
        snap.put("status", "AWAITING_PAYMENT");
        audit.log("BOOKING_CREATE", "booking", b.getId(), null, snap);

        // Chủ xe chỉ được báo sau khi khách thanh toán xong (xem PaymentService.pay)
        return toDto(b, v, p.coupon == null ? null : p.coupon.getCode(), true);
    }

    @Transactional(readOnly = true)
    public List<BookingDto> mine() {
        UUID me = SecurityUtils.current().id();
        return bookings.findByCustomerIdOrderByCreatedAtDesc(me).stream()
                .map(b -> toDto(b, vehicles.findById(b.getVehicleId()).orElse(null), null, false)).toList();
    }

    /** Khách xem đơn của mình; chủ xe xem đơn của xe mình; admin xem tất cả. */
    @Transactional(readOnly = true)
    public BookingDto get(UUID id) {
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Booking not found"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("You are not allowed to view this booking");
        String code = b.getCouponId() == null ? null : coupons.findById(b.getCouponId()).map(Coupon::getCode).orElse(null);
        return toDto(b, v, code, true);
    }


    // ---------- CV61: chủ xe duyệt đơn, quản lý trạng thái + lịch sử ----------

    /** Đơn của các xe do tôi sở hữu (mới nhất trước). */
    @Transactional(readOnly = true)
    public List<BookingDto> incoming() {
        UUID me = SecurityUtils.current().id();
        // đơn chưa thanh toán (AWAITING_PAYMENT) chưa tới chủ xe
        return bookings.findByOwner(me).stream().filter(b -> !"AWAITING_PAYMENT".equals(b.getStatus()))
                .map(b -> toDto(b, vehicles.findById(b.getVehicleId()).orElse(null), null, false)).toList();
    }

    /** Một bước đổi trạng thái: action -> (trạng thái cũ, trạng thái mới, nội dung báo cho khách). */
    private record Step(String from, String to, String title, String message) {}

    private static final Map<String, Step> STEPS = Map.of(
            "confirm", new Step("PENDING", "CONFIRMED", "Owner accepted the booking", "The owner has accepted your rental request"),
            "reject", new Step("PENDING", "REJECTED", "Owner rejected the booking", "The owner has rejected your rental request"),
            "start", new Step("CONFIRMED", "IN_PROGRESS", "Trip started", "Your trip has started, you have picked up the vehicle"),
            "complete", new Step("IN_PROGRESS", "COMPLETED", "Trip completed", "Your trip is completed, thank you"));

    /**
     * Chủ xe (hoặc admin) đổi trạng thái đơn theo vòng đời:
     * PENDING -confirm-> CONFIRMED | PENDING -reject-> REJECTED | CONFIRMED -start-> IN_PROGRESS | IN_PROGRESS -complete-> COMPLETED.
     * Ghi lịch sử, ghi audit và gửi thông báo cho khách.
     */
    @Transactional
    public BookingDto changeStatus(UUID id, String action, String note) {
        // đơn chỉ được hoàn thành tự động khi tới hạn trả xe, không ai bấm tay
        if ("complete".equals(action)) throw AppException.badRequest("The booking completes automatically when the return time is reached");
        // đơn tự xác nhận khi khách thanh toán xong, chủ xe chỉ còn việc giao xe
        if ("confirm".equals(action) || "reject".equals(action)) {
            throw AppException.badRequest("Bookings are confirmed automatically once the customer pays. The owner only hands over the vehicle");
        }
        Step step = STEPS.get(action);
        if (step == null) throw AppException.badRequest("Invalid action");
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Booking not found"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        // Admin chỉ xem và hỗ trợ (huỷ + hoàn tiền qua cancel); nhận/từ chối/giao xe là quyền của chủ xe
        Ownership.requireOwner(v.getOwnerId(), "this booking (only the vehicle owner can hand over the vehicle)");
        if (!step.from().equals(b.getStatus())) {
            throw AppException.conflict("Booking is currently " + b.getStatus() + ", this action is not allowed");
        }
        if ("start".equals(action)) {
            if (b.getPickupDatetime().isAfter(LocalDateTime.now())) {
                throw AppException.conflict("It is not pickup time yet, you can hand over the vehicle from " + b.getPickupDatetime().toString().replace('T', ' '));
            }
            if (bookings.existsByVehicleIdAndStatusAndIdNot(b.getVehicleId(), "IN_PROGRESS", b.getId())) {
                throw AppException.conflict("This vehicle is still with another customer, it cannot be handed over yet");
            }
        }
        if ("confirm".equals(action) && !b.getReturnDatetime().isAfter(LocalDateTime.now())) {
            throw AppException.conflict("Booking is overdue and cannot be accepted");
        }
        String old = b.getStatus();
        b.setStatus(step.to());
        bookings.save(b);
        UUID me = SecurityUtils.current().id();
        String n = note == null || note.isBlank() ? null : note.trim();
        history.save(new BookingStatusHistory(b.getId(), step.to(), me, n != null ? n : step.title()));
        audit.log("BOOKING_STATUS_CHANGE", "booking", b.getId(), Map.of("status", old), Map.of("status", step.to()));

        Notification noti = new Notification();
        noti.setUserId(b.getCustomerId());
        noti.setTitle(step.title());
        noti.setMessage(step.message() + " " + vehicleName(v) + (n != null ? ". Note: " + n : "."));
        noti.setType("BOOKING");
        noti.setRefId(b.getId().toString());
        notifications.save(noti);
        return toDto(b, v, null, true);
    }


    /** Tự hoàn thành các đơn đang thuê mà giờ trả xe đã tới. Được gọi định kỳ bởi BookingScheduler. */
    @Transactional
    public int autoCompleteDue() {
        Step step = STEPS.get("complete");
        int n = 0;
        LocalDateTime now = LocalDateTime.now();
        List<Booking> due = new ArrayList<>(bookings.findByStatusAndReturnDatetimeLessThanEqual("IN_PROGRESS", now));
        // chủ xe quên bấm "giao xe": tới giờ trả vẫn tự hoàn thành để đơn không bị kẹt
        due.addAll(bookings.findByStatusAndReturnDatetimeLessThanEqual("CONFIRMED", now));
        for (Booking b : due) {
            boolean notHandedOver = "CONFIRMED".equals(b.getStatus());
            b.setStatus(step.to());
            bookings.save(b);
            history.save(new BookingStatusHistory(b.getId(), step.to(), null, notHandedOver
                    ? "Return time reached, handover was not confirmed, booking completed automatically"
                    : "Return time reached, booking completed automatically"));
            Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
            String name = v == null ? "" : vehicleName(v);
            for (UUID uid : new UUID[] {b.getCustomerId(), v == null ? null : v.getOwnerId()}) {
                if (uid == null) continue;
                Notification noti = new Notification();
                noti.setUserId(uid);
                noti.setTitle(step.title());
                noti.setMessage("The return time has passed, your trip " + name + " was completed automatically.");
                noti.setType("BOOKING");
                noti.setRefId(b.getId().toString());
                notifications.save(noti);
            }
            n++;
        }
        return n;
    }

    /** Tự huỷ các đơn chờ thanh toán quá PAYMENT_TIMEOUT_MINUTES phút: nhả xe, trả lượt mã giảm giá, báo khách. Được gọi định kỳ bởi BookingScheduler. */
    @Transactional
    public int expireUnpaid() {
        int n = 0;
        for (Booking b : bookings.findByStatusAndCreatedAtBefore("AWAITING_PAYMENT", LocalDateTime.now().minusMinutes(PAYMENT_TIMEOUT_MINUTES))) {
            b.setStatus("CANCELLED");
            bookings.save(b);
            if (b.getCouponId() != null) {
                coupons.findById(b.getCouponId()).ifPresent(c -> { c.setUsedCount(Math.max(0, c.getUsedCount() - 1)); coupons.save(c); });
            }
            history.save(new BookingStatusHistory(b.getId(), "CANCELLED", null, "Payment was not completed in " + PAYMENT_TIMEOUT_MINUTES + " minutes, booking cancelled automatically"));
            Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
            Notification noti = new Notification();
            noti.setUserId(b.getCustomerId());
            noti.setTitle("Booking cancelled");
            noti.setMessage("Your booking" + (v == null ? "" : " " + vehicleName(v)) + " was cancelled because the payment was not completed in time.");
            noti.setType("BOOKING");
            noti.setRefId(b.getId().toString());
            notifications.save(noti);
            n++;
        }
        return n;
    }

    // ---------- CV74: admin xem mọi đơn ----------

    /** Admin: danh sách mọi đơn, lọc theo trạng thái, mới nhất trước. */
    @Transactional(readOnly = true)
    public com.vehiclerental.common.PageResponse<BookingDto> adminList(String status, String q, int page, int size) {
        var pageable = org.springframework.data.domain.PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"));
        var result = bookings.adminSearch(status == null ? "" : status.trim().toUpperCase(),
                "%" + (q == null ? "" : q.trim().toLowerCase()) + "%", pageable);
        return com.vehiclerental.common.PageResponse.of(result.map(b -> toDto(b, vehicles.findById(b.getVehicleId()).orElse(null), null, false)));
    }

    // ---------- CV68: huỷ đơn và hoàn tiền ----------

    /**
     * Chính sách hoàn tiền khi KHÁCH huỷ: trước giờ nhận xe từ 48 giờ trở lên hoàn 100%, từ 24 đến 48 giờ hoàn 50%,
     * dưới 24 giờ không hoàn. Chủ xe hoặc admin huỷ thì luôn hoàn 100%.
     */
    private int refundPercent(Booking b, boolean byCustomer) {
        if (!byCustomer) return 100;
        long hours = Duration.between(LocalDateTime.now(), b.getPickupDatetime()).toHours();
        if (hours >= 48) return 100;
        if (hours >= 24) return 50;
        return 0;
    }

    private static final String POLICY = "Customer cancels 48 hours or more before pickup: 100% refund; 24 to 48 hours: 50% refund; under 24 hours: no refund. Owner cancellations are refunded 100%.";

    @Transactional(readOnly = true)
    public CancelPreview cancelPreview(UUID id) {
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Booking not found"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("You are not allowed to access this booking");
        boolean byCustomer = SecurityUtils.current().id().equals(b.getCustomerId());
        Payment paid = payments.findByBookingIdOrderByCreatedAtDesc(id).stream().filter(p -> "PAID".equals(p.getStatus())).findFirst().orElse(null);
        int pct = refundPercent(b, byCustomer);
        BigDecimal amount = paid == null ? BigDecimal.ZERO : paid.getAmount();
        return new CancelPreview(paid != null, pct, amount, paid == null ? BigDecimal.ZERO : refundOf(amount, pct), POLICY);
    }

    private BigDecimal refundOf(BigDecimal amount, int pct) {
        return amount.multiply(BigDecimal.valueOf(pct)).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
    }

    /** Huỷ đơn khi còn PENDING hoặc CONFIRMED. Khách (đơn của mình) hoặc chủ xe, admin chỉ xem. Nếu đã thanh toán thì hoàn tiền theo chính sách. */
    @Transactional
    public BookingDto cancel(UUID id, String note) {
        UUID me = SecurityUtils.current().id();
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Booking not found"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        // admin chỉ xem, không huỷ thay ai
        boolean party = me.equals(b.getCustomerId()) || (v != null && me.equals(v.getOwnerId()));
        if (!party) throw AppException.forbidden("You are not allowed to cancel this booking");
        if (!List.of("AWAITING_PAYMENT", "PENDING", "CONFIRMED").contains(b.getStatus())) {
            throw AppException.conflict("Only unpaid or confirmed bookings can be cancelled (booking is currently " + b.getStatus() + ")");
        }
        boolean byCustomer = me.equals(b.getCustomerId());
        int pct = refundPercent(b, byCustomer);

        // hoàn tiền nếu đã thanh toán
        BigDecimal refunded = BigDecimal.ZERO;
        Payment paid = payments.findByBookingIdOrderByCreatedAtDesc(id).stream().filter(p -> "PAID".equals(p.getStatus())).findFirst().orElse(null);
        if (paid != null && pct > 0) {
            refunded = refundOf(paid.getAmount(), pct);
            paid.setRefundAmount(refunded);
            paid.setRefundedAt(LocalDateTime.now());
            paid.setStatus("REFUNDED");
            payments.save(paid);
        }
        // trả lại lượt dùng mã giảm giá
        if (b.getCouponId() != null) {
            coupons.findById(b.getCouponId()).ifPresent(c -> { c.setUsedCount(Math.max(0, c.getUsedCount() - 1)); coupons.save(c); });
        }
        String old = b.getStatus();
        b.setStatus("CANCELLED");
        bookings.save(b);
        String n = note == null || note.isBlank() ? null : note.trim();
        String hist = (byCustomer ? "Customer cancelled the booking" : "Owner/admin cancelled the booking") + (paid != null ? ", refund " + refunded.toPlainString() + " VND (" + pct + "%)" : "") + (n != null ? ". " + n : "");
        history.save(new BookingStatusHistory(b.getId(), "CANCELLED", me, hist.length() > 500 ? hist.substring(0, 500) : hist));
        audit.log("BOOKING_CANCEL", "booking", b.getId(), Map.of("status", old), Map.of("status", "CANCELLED", "refund", refunded));

        UUID other = byCustomer ? (v == null ? null : v.getOwnerId()) : b.getCustomerId();
        if (other != null) {
            Notification noti = new Notification();
            noti.setUserId(other);
            noti.setTitle("The booking has been cancelled");
            noti.setMessage((byCustomer ? "Customer" : "Owner") + " cancelled the booking" + (v == null ? "" : " xe " + vehicleName(v)) + (paid != null ? ". Refund " + refunded.toPlainString() + " VND." : "."));
            noti.setType("BOOKING");
            noti.setRefId(b.getId().toString());
            notifications.save(noti);
        }
        return toDto(b, v, null, true);
    }

    // ---------- helpers ----------

    private static String orDefault(String s, String d) {
        return s == null || s.isBlank() ? d : s.trim();
    }

    private String vehicleName(Vehicle v) {
        return v.getBrand().getName() + " " + v.getModel();
    }

    private String primaryImage(Vehicle v) {
        List<VehicleImage> imgs = images.findByVehicleIdOrderByDisplayOrderAscIdAsc(v.getId());
        return imgs.stream().filter(VehicleImage::isPrimaryImage).findFirst().or(() -> imgs.stream().findFirst()).map(VehicleImage::getImageUrl).orElse(null);
    }

    private BookingDto toDto(Booking b, Vehicle v, String couponCode, boolean withHistory) {
        String image = v == null ? null : primaryImage(v);
        var customer = users.findById(b.getCustomerId()).orElse(null);
        var owner = v == null || v.getOwnerId() == null ? null : users.findById(v.getOwnerId()).orElse(null);
        String customerName = customer == null ? null : customer.getFullName();
        String customerPhone = customer == null ? null : customer.getPhone();
        String ownerName = owner == null ? null : owner.getFullName();
        String ownerPhone = owner == null ? null : owner.getPhone();
        List<StatusHistoryDto> hist = withHistory
                ? history.findByBookingIdOrderByCreatedAtAsc(b.getId()).stream().map(h -> new StatusHistoryDto(h.getStatus(), h.getNote(), h.getCreatedAt())).toList()
                : List.of();
        return new BookingDto(b.getId(), b.getVehicleId(), v == null ? "(vehicle deleted)" : vehicleName(v), image, b.getCustomerId(), customerName, customerPhone, ownerName, ownerPhone,
                b.getPickupDatetime(), b.getReturnDatetime(), b.getPickupLocation(), b.getReturnLocation(), b.getTotalDays(),
                b.getSubtotal(), b.getDiscount(), b.getTax(), b.getTotalAmount(), v == null ? null : v.getSecurityDeposit(),
                couponCode, b.getStatus(), b.getCreatedAt(), hist);
    }
}
