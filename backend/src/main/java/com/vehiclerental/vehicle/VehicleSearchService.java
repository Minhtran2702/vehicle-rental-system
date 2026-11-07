package com.vehiclerental.vehicle;

import com.vehiclerental.common.AppException;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.entity.Booking;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.entity.VehicleFeature;
import com.vehiclerental.entity.VehicleImage;
import com.vehiclerental.repository.BookingRepository;
import com.vehiclerental.repository.UserProfileRepository;
import com.vehiclerental.repository.UserRepository;
import com.vehiclerental.repository.VehicleFeatureRepository;
import com.vehiclerental.repository.VehicleImageRepository;
import com.vehiclerental.repository.VehicleLocationRepository;
import com.vehiclerental.repository.VehicleRepository;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Card;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Detail;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Owner;
import com.vehiclerental.vehicle.dto.VehicleDtos.ImageDto;
import com.vehiclerental.vehicle.dto.VehicleDtos.LocationDto;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * CV55: tìm kiếm, lọc, sắp xếp danh mục xe và xem chi tiết xe (công khai).
 * Chỉ trả xe đang hoạt động (ACTIVE). Lọc theo ngày thuê dùng cùng quy tắc "đang giữ xe" với module đặt xe.
 */
@Service
public class VehicleSearchService {

    /** Các trạng thái đơn đang giữ xe (giống BookingService.HOLDING). */
    private static final List<String> HOLDING = List.of("PENDING", "CONFIRMED", "IN_PROGRESS");
    /** Đơn coi là xe "đang có khách" khi đã tới giờ nhận. */
    private static final List<String> IN_USE = List.of("CONFIRMED", "IN_PROGRESS");
    private static final int MAX_SIZE = 50;

    /** Bộ lọc tìm xe; trường nào null thì không lọc. */
    public record Filter(String q, String location, Long brandId, String brand, Long categoryId, String category, BigDecimal minPrice,
                         BigDecimal maxPrice, Integer seats, String transmission, String fuelType,
                         LocalDateTime from, LocalDateTime to) {}

    private final VehicleRepository vehicles;
    private final VehicleImageRepository images;
    private final VehicleFeatureRepository features;
    private final VehicleLocationRepository locations;
    private final UserRepository users;
    private final UserProfileRepository profiles;
    private final BookingRepository bookings;

    public VehicleSearchService(VehicleRepository vehicles, VehicleImageRepository images, VehicleFeatureRepository features,
                                VehicleLocationRepository locations, UserRepository users, UserProfileRepository profiles,
                                BookingRepository bookings) {
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.images = images;
        this.features = features;
        this.locations = locations;
        this.users = users;
        this.profiles = profiles;
    }

    @Transactional(readOnly = true)
    public PageResponse<Card> search(Filter f, String sort, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_SIZE), sortOf(sort));
        return PageResponse.of(vehicles.findAll(spec(f), pageable).map(this::toCard));
    }

    @Transactional(readOnly = true)
    public Detail detail(UUID id) {
        Vehicle v = vehicles.findById(id).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        // Xe đã bị ẩn / ngừng cho thuê thì khách không xem được
        if ("INACTIVE".equals(v.getStatus()) || "HIDDEN".equals(v.getStatus())) throw AppException.notFound("Không tìm thấy xe");
        List<ImageDto> imgs = images.findByVehicleIdOrderByDisplayOrderAscIdAsc(v.getId()).stream()
                .map(i -> new ImageDto(i.getId(), i.getImageUrl(), i.isPrimaryImage(), i.getDisplayOrder())).toList();
        List<String> feats = features.findByVehicleIdOrderByIdAsc(v.getId()).stream().map(VehicleFeature::getFeatureName).toList();
        LocationDto loc = locations.findByVehicleId(v.getId())
                .map(l -> new LocationDto(l.getLatitude(), l.getLongitude(), l.getAddress(), l.getLastUpdated())).orElse(null);
        Owner owner = users.findById(v.getOwnerId())
                .map(u -> new Owner(u.getId(), u.getFullName(), profiles.findByUserId(u.getId()).map(p -> p.getAvatarUrl()).orElse(null)))
                .orElse(null);
        return new Detail(v.getId(), v.getBrand().getName() + " " + v.getModel(), v.getBrand().getId(), v.getBrand().getName(),
                v.getCategory().getId(), v.getCategory().getName(), v.getModel(), v.getColor(), v.getTransmission(), v.getFuelType(),
                v.getSeats(), v.getYear(), v.getMileage(), v.getPricePerDay(), v.getSecurityDeposit(), v.getDescription(),
                v.getStatus(), v.getAverageRating(), v.getTotalReviews(), imgs, feats, loc, owner, v.getCreatedAt());
    }

    // ---------------- nội bộ ----------------

    private Sort sortOf(String sort) {
        String s = sort == null ? "" : sort;
        return switch (s) {
            case "price_asc" -> Sort.by("pricePerDay").ascending().and(Sort.by("id"));
            case "price_desc" -> Sort.by("pricePerDay").descending().and(Sort.by("id"));
            case "rating" -> Sort.by(Sort.Order.desc("averageRating"), Sort.Order.desc("totalReviews"), Sort.Order.asc("id"));
            default -> Sort.by(Sort.Order.desc("createdAt"), Sort.Order.asc("id")); // newest
        };
    }

    private Specification<Vehicle> spec(Filter f) {
        return (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(root.get("status"), "ACTIVE"));
            if (notBlank(f.q())) {
                // tach tu khoa theo khoang trang; moi tu phai la DAU cua mot tu trong hang / dong xe / loai xe
                // (vd "y" khop "Yaris" chu khong khop "Toyota"); tu tu 3 chu tro len con tim them trong mo ta
                for (String raw : f.q().trim().toLowerCase().split("\\s+")) {
                    String word = raw.replace("%", "").replace("_", "");
                    if (word.isEmpty()) continue;
                    String start = word + "%";
                    String inner = "% " + word + "%";
                    List<Predicate> any = new ArrayList<>();
                    for (jakarta.persistence.criteria.Expression<String> col : List.of(
                            cb.lower(root.get("brand").get("name")),
                            cb.lower(root.<String>get("model")),
                            cb.lower(root.get("category").get("name")))) {
                        any.add(cb.like(col, start));
                        any.add(cb.like(col, inner));
                    }
                    if (word.length() >= 3) any.add(cb.like(cb.lower(cb.coalesce(root.<String>get("description"), "")), "%" + word + "%"));
                    ps.add(cb.or(any.toArray(new Predicate[0])));
                }
            }
            if (notBlank(f.location())) {
                // loc theo dia chi nhan xe (vd "Ha Noi", "Quan 1"): xe co vi tri khop
                var sub = query.subquery(Long.class);
                var l = sub.from(com.vehiclerental.entity.VehicleLocation.class);
                sub.select(cb.literal(1L)).where(cb.equal(l.get("vehicleId"), root.get("id")),
                        cb.like(cb.lower(cb.coalesce(l.<String>get("address"), "")), "%" + f.location().trim().toLowerCase().replace("%", "").replace("_", "") + "%"));
                ps.add(cb.exists(sub));
            }
            if (f.brandId() != null) ps.add(cb.equal(root.get("brand").get("id"), f.brandId()));
            if (notBlank(f.brand())) ps.add(cb.equal(cb.lower(root.get("brand").get("name")), f.brand().trim().toLowerCase()));
            if (f.categoryId() != null) ps.add(cb.equal(root.get("category").get("id"), f.categoryId()));
            if (notBlank(f.category())) ps.add(cb.equal(cb.lower(root.get("category").get("name")), f.category().trim().toLowerCase()));
            if (f.minPrice() != null) ps.add(cb.greaterThanOrEqualTo(root.<BigDecimal>get("pricePerDay"), f.minPrice()));
            if (f.maxPrice() != null) ps.add(cb.lessThanOrEqualTo(root.<BigDecimal>get("pricePerDay"), f.maxPrice()));
            if (f.seats() != null) ps.add(cb.equal(root.get("seats"), f.seats().shortValue()));
            if (notBlank(f.transmission())) ps.add(cb.equal(cb.upper(root.get("transmission")), f.transmission().trim().toUpperCase()));
            if (notBlank(f.fuelType())) ps.add(cb.equal(cb.upper(root.get("fuelType")), f.fuelType().trim().toUpperCase()));
            if (f.from() == null || f.to() == null) {
                // Không chọn ngày: ẩn xe đang có khách thuê ngay lúc này (đơn đã xác nhận / đang thuê, đã tới giờ nhận và chưa tới giờ trả)
                LocalDateTime now = LocalDateTime.now();
                Subquery<Long> cur = query.subquery(Long.class);
                Root<Booking> cb2 = cur.from(Booking.class);
                cur.select(cb.literal(1L)).where(
                        cb.equal(cb2.get("vehicleId"), root.get("id")),
                        cb2.get("status").in(IN_USE),
                        cb.lessThanOrEqualTo(cb2.<LocalDateTime>get("pickupDatetime"), now),
                        cb.greaterThan(cb2.<LocalDateTime>get("returnDatetime"), now));
                ps.add(cb.not(cb.exists(cur)));
            }
            if (f.from() != null && f.to() != null) {
                // Loại các xe đã có đơn đang giữ xe trùng khoảng [from, to)
                Subquery<Long> sub = query.subquery(Long.class);
                Root<Booking> b = sub.from(Booking.class);
                sub.select(cb.literal(1L)).where(
                        cb.equal(b.get("vehicleId"), root.get("id")),
                        b.get("status").in(HOLDING),
                        cb.lessThan(b.<LocalDateTime>get("pickupDatetime"), f.to()),
                        cb.greaterThan(b.<LocalDateTime>get("returnDatetime"), f.from()));
                ps.add(cb.not(cb.exists(sub)));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
    }

    /** Cũng dùng cho danh sách yêu thích (FavoriteService). */
    Card toCard(Vehicle v) {
        List<VehicleImage> imgs = images.findByVehicleIdOrderByDisplayOrderAscIdAsc(v.getId());
        String cover = imgs.stream().filter(VehicleImage::isPrimaryImage).map(VehicleImage::getImageUrl).findFirst()
                .orElse(imgs.isEmpty() ? null : imgs.get(0).getImageUrl());
        LocalDateTime now = LocalDateTime.now();
        // Xe đang có khách thuê: lấy giờ trả muộn nhất của các đơn đang diễn ra để báo "trống từ ..."
        LocalDateTime freeFrom = bookings.findBusy(v.getId(), IN_USE, now).stream()
                .filter(b -> !b.getPickupDatetime().isAfter(now)).map(Booking::getReturnDatetime).max(LocalDateTime::compareTo).orElse(null);
        return new Card(v.getId(), v.getBrand().getName() + " " + v.getModel(), v.getBrand().getName(), v.getCategory().getName(),
                v.getSeats(), v.getTransmission(), v.getFuelType(), v.getPricePerDay(), cover, v.getAverageRating(), v.getTotalReviews(),
                locations.findByVehicleId(v.getId()).map(com.vehiclerental.entity.VehicleLocation::getAddress).orElse(null),
                freeFrom == null ? "AVAILABLE" : "RENTED", freeFrom);
    }

    private static boolean notBlank(String s) { return s != null && !s.isBlank(); }

    /** Nhận "2026-11-10" hoặc "2026-11-10T08:00"; chỉ có ngày thì from = đầu ngày, to = cuối ngày. */
    static LocalDateTime parse(String s, boolean endOfDay) {
        if (s == null || s.isBlank()) return null;
        try {
            if (s.length() <= 10) {
                LocalDate d = LocalDate.parse(s);
                return endOfDay ? d.atTime(LocalTime.of(23, 59)) : d.atStartOfDay();
            }
            return LocalDateTime.parse(s);
        } catch (RuntimeException e) {
            throw AppException.badRequest("Ngày giờ không hợp lệ: " + s);
        }
    }
}
