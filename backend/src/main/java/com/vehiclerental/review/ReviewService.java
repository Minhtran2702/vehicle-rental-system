package com.vehiclerental.review;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.Notification;
import com.vehiclerental.entity.Review;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.entity.VehicleImage;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.NotificationRepository;
import com.vehiclerental.repository.ReviewRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleImageRepository;
import com.vehiclerental.repository.VehicleRepository;
import com.vehiclerental.review.dto.ReviewDtos.CreateReviewRequest;
import com.vehiclerental.review.dto.ReviewDtos.PendingReviewDto;
import com.vehiclerental.review.dto.ReviewDtos.ReviewDto;
import com.vehiclerental.review.dto.ReviewDtos.VehicleReviews;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Đánh giá và xếp hạng xe (CV65).
 * Quy tắc: chỉ người thuê của đơn COMPLETED mới được đánh giá, mỗi đơn đánh giá đúng 1 lần, từ 1 đến 5 sao.
 * Sau mỗi đánh giá, điểm trung bình và tổng số đánh giá của xe được tính lại.
 */
@Service
public class ReviewService {

    private final ReviewRepository reviews;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final VehicleImageRepository images;
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final AuditService audit;

    public ReviewService(ReviewRepository reviews, BookingRepository bookings, VehicleRepository vehicles, VehicleImageRepository images,
                         UserRepository users, NotificationRepository notifications, AuditService audit) {
        this.reviews = reviews;
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.images = images;
        this.users = users;
        this.notifications = notifications;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<PendingReviewDto> pending() {
        UUID me = SecurityUtils.current().id();
        return bookings.findByCustomerIdAndStatusOrderByReturnDatetimeDesc(me, "COMPLETED").stream()
                .filter(b -> !reviews.existsByBookingId(b.getId()))
                .map(b -> {
                    Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
                    return new PendingReviewDto(b.getId(), b.getVehicleId(), v == null ? "(vehicle deleted)" : name(v), v == null ? null : image(v),
                            b.getPickupDatetime(), b.getReturnDatetime());
                }).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> mine() {
        return reviews.findByCustomerIdOrderByCreatedAtDesc(SecurityUtils.current().id()).stream().map(this::toDto).toList();
    }

    /** Công khai: điểm tổng hợp và các đánh giá của một xe. */
    @Transactional(readOnly = true)
    public VehicleReviews ofVehicle(UUID vehicleId) {
        Vehicle v = vehicles.findById(vehicleId).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        List<ReviewDto> list = reviews.findByVehicleIdAndHiddenFalseOrderByCreatedAtDesc(vehicleId).stream().map(this::toDto).toList();
        return new VehicleReviews(v.getAverageRating().doubleValue(), v.getTotalReviews(), list);
    }

    @Transactional
    public ReviewDto create(CreateReviewRequest req) {
        UUID me = SecurityUtils.current().id();
        Booking b = bookings.findById(req.bookingId()).orElseThrow(() -> AppException.notFound("Booking not found"));
        if (!me.equals(b.getCustomerId())) throw AppException.forbidden("You can only review your own trips");
        if (!"COMPLETED".equals(b.getStatus())) throw AppException.conflict("You can only review a completed trip");
        if (reviews.existsByBookingId(b.getId())) throw AppException.conflict("This booking has already been reviewed");

        Vehicle v = vehicles.lockById(b.getVehicleId()).orElseThrow(() -> AppException.notFound("Vehicle not found"));
        Review r = new Review();
        r.setBookingId(b.getId());
        r.setCustomerId(me);
        r.setVehicleId(v.getId());
        r.setRating(req.rating().shortValue());
        r.setComment(req.comment() == null || req.comment().isBlank() ? null : req.comment().trim());
        r = reviews.save(r);
        reviews.flush();

        recalc(v);

        audit.log("REVIEW_CREATE", "review", r.getId(), null, Map.of("vehicleId", v.getId().toString(), "rating", req.rating()));
        Notification n = new Notification();
        n.setUserId(v.getOwnerId());
        n.setTitle("New review for " + name(v));
        n.setMessage("Your vehicle just received " + req.rating() + " star(s)"
                + (r.getComment() == null ? "." : ": \"" + (r.getComment().length() > 120 ? r.getComment().substring(0, 120) + "..." : r.getComment()) + "\""));
        n.setType("REVIEW");
        n.setRefId(v.getId().toString()); // bấm thông báo thì nhảy tới xe được đánh giá
        notifications.save(n);
        return toDto(r);
    }

    /** Tính lại điểm trung bình và tổng số đánh giá của xe (không tính đánh giá đã ẩn). */
    private void recalc(Vehicle v) {
        List<Object[]> st = reviews.statsOf(v.getId());
        long count = ((Number) st.get(0)[0]).longValue();
        double avg = ((Number) st.get(0)[1]).doubleValue();
        v.setTotalReviews((int) count);
        v.setAverageRating(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
        vehicles.save(v);
    }

    /** Admin: danh sách mọi đánh giá. rating 0 = tất cả; hidden: "" tất cả, "true" đã ẩn, "false" đang hiện. */
    @Transactional(readOnly = true)
    public com.vehiclerental.common.PageResponse<ReviewDto> adminList(String q, int rating, String hidden, int page, int size) {
        int h = "true".equalsIgnoreCase(hidden) ? 1 : "false".equalsIgnoreCase(hidden) ? 0 : -1;
        var pageable = org.springframework.data.domain.PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"));
        return com.vehiclerental.common.PageResponse.of(reviews.adminSearch(rating, h, "%" + (q == null ? "" : q.trim().toLowerCase()) + "%", pageable).map(this::toDto));
    }

    /** Admin: ẩn / hiện một đánh giá, điểm trung bình của xe được tính lại. */
    @Transactional
    public ReviewDto setHidden(UUID id, boolean hidden) {
        Review r = reviews.findById(id).orElseThrow(() -> AppException.notFound("Review not found"));
        if (r.isHidden() != hidden) {
            r.setHidden(hidden);
            reviews.saveAndFlush(r);
            vehicles.lockById(r.getVehicleId()).ifPresent(this::recalc);
            audit.log(hidden ? "REVIEW_HIDE" : "REVIEW_SHOW", "review", r.getId(), Map.of("hidden", !hidden), Map.of("hidden", hidden));
        }
        return toDto(r);
    }

    private ReviewDto toDto(Review r) {
        Vehicle v = vehicles.findById(r.getVehicleId()).orElse(null);
        String who = users.findById(r.getCustomerId()).map(u -> u.getFullName()).orElse("User");
        return new ReviewDto(r.getId(), r.getBookingId(), r.getVehicleId(), v == null ? "(vehicle deleted)" : name(v), who,
                r.getRating(), r.getComment(), r.getCreatedAt(), r.isHidden());
    }

    private String name(Vehicle v) {
        return v.getBrand().getName() + " " + v.getModel();
    }

    private String image(Vehicle v) {
        List<VehicleImage> imgs = images.findByVehicleIdOrderByDisplayOrderAscIdAsc(v.getId());
        return imgs.stream().filter(VehicleImage::isPrimaryImage).findFirst().or(() -> imgs.stream().findFirst()).map(VehicleImage::getImageUrl).orElse(null);
    }
}
