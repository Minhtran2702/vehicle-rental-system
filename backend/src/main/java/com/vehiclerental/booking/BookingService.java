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
    static final List<String> HOLDING = List.of("PENDING", "CONFIRMED", "IN_PROGRESS");
    static final BigDecimal VAT = new BigDecimal("0.10");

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
        Vehicle v = vehicles.findById(vehicleId).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        List<BusyPeriod> busy = bookings.findBusy(vehicleId, HOLDING, LocalDateTime.now()).stream()
                .map(b -> new BusyPeriod(b.getPickupDatetime(), b.getReturnDatetime())).toList();
        String reason = unavailableReason(v, from, to, null);
        return new Availability(reason == null, reason, busy);
    }

    /** null nếu đặt được, ngược lại là lý do. `me` != null thì kiểm tra thêm "xe của chính mình". */
    private String unavailableReason(Vehicle v, LocalDateTime from, LocalDateTime to, UUID me) {
        if ("MAINTENANCE".equals(v.getStatus())) return "Xe đang bảo dưỡng";
        if (!"ACTIVE".equals(v.getStatus())) return "Xe hiện không cho thuê";
        if (me != null && me.equals(v.getOwnerId())) return "Bạn không thể thuê xe của chính mình";
        if (from != null && to != null) {
            if (!to.isAfter(from)) return "Giờ trả xe phải sau giờ nhận xe";
            if (from.isBefore(LocalDateTime.now())) return "Giờ nhận xe phải ở tương lai";
            if (bookings.existsOverlap(v.getId(), HOLDING, from, to)) return "Xe đã có người đặt trong khoảng thời gian này";
        }
        return null;
    }

    // ---------- CV54: tính giá + coupon ----------

    @Transactional(readOnly = true)
    public Quote quote(QuoteRequest req) {
        Vehicle v = vehicles.findById(req.vehicleId()).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        return price(v, req.pickupDatetime(), req.returnDatetime(), req.couponCode()).quote;
    }

    private record Priced(Quote quote, Coupon coupon) {}

    private Priced price(Vehicle v, LocalDateTime from, LocalDateTime to, String couponCode) {
        if (!to.isAfter(from)) throw AppException.badRequest("Giờ trả xe phải sau giờ nhận xe");
        long minutes = Duration.between(from, to).toMinutes();
        // tinh theo nua ngay: toi 12 tieng = 0.5 ngay, 24 tieng = 1 ngay, 36 tieng = 1.5 ngay (lam tron len theo moi 12 tieng)
        long halfDays = Math.max(1, (minutes + 719) / 720);
        BigDecimal days = BigDecimal.valueOf(halfDays).divide(BigDecimal.valueOf(2), 1, RoundingMode.UNNECESSARY);
        BigDecimal subtotal = v.getPricePerDay().multiply(days).setScale(0, RoundingMode.HALF_UP);

        Coupon coupon = null;
        BigDecimal discount = BigDecimal.ZERO;
        if (couponCode != null && !couponCode.isBlank()) {
            coupon = coupons.findByCodeIgnoreCase(couponCode.trim()).orElseThrow(() -> AppException.badRequest("Mã giảm giá không tồn tại"));
            discount = discountOf(coupon, subtotal);
        }
        BigDecimal tax = subtotal.subtract(discount).multiply(VAT).setScale(0, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.subtract(discount).add(tax);
        Quote q = new Quote(v.getId(), vehicleName(v), primaryImage(v), v.getPricePerDay(), days, subtotal, coupon == null ? null : coupon.getCode(),
                discount, tax, total, v.getSecurityDeposit());
        return new Priced(q, coupon);
    }

    private BigDecimal discountOf(Coupon c, BigDecimal subtotal) {
        LocalDateTime now = LocalDateTime.now();
        if (!c.isActive()) throw AppException.badRequest("Mã giảm giá đã ngừng áp dụng");
        if (now.isBefore(c.getValidFrom()) || now.isAfter(c.getValidTo())) throw AppException.badRequest("Mã giảm giá đã hết hạn hoặc chưa đến ngày áp dụng");
        if (c.getUsedCount() >= c.getUsageLimit()) throw AppException.badRequest("Mã giảm giá đã hết lượt dùng");
        if (subtotal.compareTo(c.getMinOrderAmount()) < 0) {
            throw AppException.badRequest("Đơn tối thiểu " + c.getMinOrderAmount().setScale(0, RoundingMode.HALF_UP).toPlainString() + " đ để dùng mã này");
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
        Vehicle v = vehicles.lockById(req.vehicleId()).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        String reason = unavailableReason(v, req.pickupDatetime(), req.returnDatetime(), me);
        if (reason != null) throw AppException.conflict(reason);

        Priced p = price(v, req.pickupDatetime(), req.returnDatetime(), req.couponCode());
        Booking b = new Booking();
        b.setCustomerId(me);
        b.setVehicleId(v.getId());
        b.setPickupDatetime(req.pickupDatetime());
        b.setReturnDatetime(req.returnDatetime());
        b.setPickupLocation(orDefault(req.pickupLocation(), "Nhận xe tại chủ xe"));
        b.setReturnLocation(orDefault(req.returnLocation(), "Trả xe tại chủ xe"));
        b.setTotalDays(p.quote.totalDays());
        b.setSubtotal(p.quote.subtotal());
        b.setDiscount(p.quote.discount());
        b.setTax(p.quote.tax());
        b.setTotalAmount(p.quote.totalAmount());
        b.setStatus("PENDING");
        if (p.coupon != null) {
            b.setCouponId(p.coupon.getId());
            p.coupon.setUsedCount(p.coupon.getUsedCount() + 1);
            coupons.save(p.coupon);
        }
        b = bookings.save(b);
        history.save(new BookingStatusHistory(b.getId(), "PENDING", me, "Khách tạo yêu cầu đặt xe"));

        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("vehicleId", v.getId().toString());
        snap.put("total", b.getTotalAmount());
        snap.put("status", "PENDING");
        audit.log("BOOKING_CREATE", "booking", b.getId(), null, snap);

        Notification n = new Notification();
        n.setUserId(v.getOwnerId());
        n.setTitle("Có yêu cầu đặt xe mới");
        n.setMessage("Xe " + vehicleName(v) + " vừa có yêu cầu đặt từ " + b.getPickupDatetime().toLocalDate() + " đến " + b.getReturnDatetime().toLocalDate() + ".");
        n.setType("BOOKING");
        n.setRefId(b.getId().toString());
        notifications.save(n);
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
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("Bạn không có quyền xem đơn này");
        String code = b.getCouponId() == null ? null : coupons.findById(b.getCouponId()).map(Coupon::getCode).orElse(null);
        return toDto(b, v, code, true);
    }


    // ---------- CV61: chủ xe duyệt đơn, quản lý trạng thái + lịch sử ----------

    /** Đơn của các xe do tôi sở hữu (mới nhất trước). */
    @Transactional(readOnly = true)
    public List<BookingDto> incoming() {
        UUID me = SecurityUtils.current().id();
        return bookings.findByOwner(me).stream()
                .map(b -> toDto(b, vehicles.findById(b.getVehicleId()).orElse(null), null, false)).toList();
    }

    /** Một bước đổi trạng thái: action -> (trạng thái cũ, trạng thái mới, nội dung báo cho khách). */
    private record Step(String from, String to, String title, String message) {}

    private static final Map<String, Step> STEPS = Map.of(
            "confirm", new Step("PENDING", "CONFIRMED", "Chủ xe đã chấp nhận đơn", "Chủ xe đã chấp nhận yêu cầu thuê"),
            "reject", new Step("PENDING", "REJECTED", "Chủ xe đã từ chối đơn", "Chủ xe đã từ chối yêu cầu thuê"),
            "start", new Step("CONFIRMED", "IN_PROGRESS", "Bắt đầu chuyến thuê", "Chuyến thuê đã bắt đầu, bạn đã nhận xe"),
            "complete", new Step("IN_PROGRESS", "COMPLETED", "Chuyến thuê hoàn thành", "Chuyến thuê đã hoàn thành, cảm ơn bạn"));

    /**
     * Chủ xe (hoặc admin) đổi trạng thái đơn theo vòng đời:
     * PENDING -confirm-> CONFIRMED | PENDING -reject-> REJECTED | CONFIRMED -start-> IN_PROGRESS | IN_PROGRESS -complete-> COMPLETED.
     * Ghi lịch sử, ghi audit và gửi thông báo cho khách.
     */
    @Transactional
    public BookingDto changeStatus(UUID id, String action, String note) {
        // đơn chỉ được hoàn thành tự động khi tới hạn trả xe, không ai bấm tay
        if ("complete".equals(action)) throw AppException.badRequest("Đơn sẽ tự hoàn thành khi đến hạn trả xe");
        Step step = STEPS.get(action);
        if (step == null) throw AppException.badRequest("Thao tác không hợp lệ");
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        Ownership.requireOwnerOrAdmin(v.getOwnerId(), "đơn này");
        if (!step.from().equals(b.getStatus())) {
            throw AppException.conflict("Đơn đang ở trạng thái " + b.getStatus() + ", không thể thực hiện thao tác này");
        }
        if ("confirm".equals(action) && !b.getReturnDatetime().isAfter(LocalDateTime.now())) {
            throw AppException.conflict("Đơn đã quá hạn, không thể chấp nhận");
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
        noti.setMessage(step.message() + " " + vehicleName(v) + (n != null ? ". Ghi chú: " + n : "."));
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
        for (Booking b : bookings.findByStatusAndReturnDatetimeLessThanEqual("IN_PROGRESS", LocalDateTime.now())) {
            b.setStatus(step.to());
            bookings.save(b);
            history.save(new BookingStatusHistory(b.getId(), step.to(), null, "Đến hạn trả xe, đơn tự hoàn thành"));
            Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
            String name = v == null ? "" : vehicleName(v);
            for (UUID uid : new UUID[] {b.getCustomerId(), v == null ? null : v.getOwnerId()}) {
                if (uid == null) continue;
                Notification noti = new Notification();
                noti.setUserId(uid);
                noti.setTitle(step.title());
                noti.setMessage("Đã đến hạn trả xe, chuyến thuê " + name + " tự hoàn thành.");
                noti.setType("BOOKING");
                noti.setRefId(b.getId().toString());
                notifications.save(noti);
            }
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

    private static final String POLICY = "Khách huỷ trước giờ nhận 48 giờ hoàn 100%, từ 24 đến 48 giờ hoàn 50%, dưới 24 giờ không hoàn. Chủ xe huỷ thì hoàn 100%.";

    @Transactional(readOnly = true)
    public CancelPreview cancelPreview(UUID id) {
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("Bạn không có quyền với đơn này");
        boolean byCustomer = SecurityUtils.current().id().equals(b.getCustomerId());
        Payment paid = payments.findByBookingIdOrderByCreatedAtDesc(id).stream().filter(p -> "PAID".equals(p.getStatus())).findFirst().orElse(null);
        int pct = refundPercent(b, byCustomer);
        BigDecimal amount = paid == null ? BigDecimal.ZERO : paid.getAmount();
        return new CancelPreview(paid != null, pct, amount, paid == null ? BigDecimal.ZERO : refundOf(amount, pct), POLICY);
    }

    private BigDecimal refundOf(BigDecimal amount, int pct) {
        return amount.multiply(BigDecimal.valueOf(pct)).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
    }

    /** Huỷ đơn khi còn PENDING hoặc CONFIRMED. Khách (đơn của mình), chủ xe hoặc admin. Nếu đã thanh toán thì hoàn tiền theo chính sách. */
    @Transactional
    public BookingDto cancel(UUID id, String note) {
        UUID me = SecurityUtils.current().id();
        Booking b = bookings.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy đơn đặt xe"));
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (!Ownership.canAccess(b.getCustomerId(), v == null ? null : v.getOwnerId())) throw AppException.forbidden("Bạn không có quyền huỷ đơn này");
        if (!List.of("PENDING", "CONFIRMED").contains(b.getStatus())) {
            throw AppException.conflict("Chỉ huỷ được đơn đang chờ duyệt hoặc đã xác nhận (đơn đang " + b.getStatus() + ")");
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
        String hist = (byCustomer ? "Khách huỷ đơn" : "Chủ xe/admin huỷ đơn") + (paid != null ? ", hoàn " + refunded.toPlainString() + " đ (" + pct + "%)" : "") + (n != null ? ". " + n : "");
        history.save(new BookingStatusHistory(b.getId(), "CANCELLED", me, hist.length() > 500 ? hist.substring(0, 500) : hist));
        audit.log("BOOKING_CANCEL", "booking", b.getId(), Map.of("status", old), Map.of("status", "CANCELLED", "refund", refunded));

        UUID other = byCustomer ? (v == null ? null : v.getOwnerId()) : b.getCustomerId();
        if (other != null) {
            Notification noti = new Notification();
            noti.setUserId(other);
            noti.setTitle("Đơn đặt xe đã bị huỷ");
            noti.setMessage((byCustomer ? "Khách" : "Chủ xe") + " đã huỷ đơn" + (v == null ? "" : " xe " + vehicleName(v)) + (paid != null ? ". Hoàn tiền " + refunded.toPlainString() + " đ." : "."));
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
        return new BookingDto(b.getId(), b.getVehicleId(), v == null ? "(xe đã xoá)" : vehicleName(v), image, b.getCustomerId(), customerName, customerPhone, ownerName, ownerPhone,
                b.getPickupDatetime(), b.getReturnDatetime(), b.getPickupLocation(), b.getReturnLocation(), b.getTotalDays(),
                b.getSubtotal(), b.getDiscount(), b.getTax(), b.getTotalAmount(), v == null ? null : v.getSecurityDeposit(),
                couponCode, b.getStatus(), b.getCreatedAt(), hist);
    }
}
