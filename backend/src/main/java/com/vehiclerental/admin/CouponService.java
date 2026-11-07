package com.vehiclerental.admin;

import com.vehiclerental.audit.AuditService;
import com.vehiclerental.common.AppException;
import com.vehiclerental.entity.Coupon;
import com.vehiclerental.repository.CouponRepository;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Chính sách coupon (CV74): admin thêm, sửa, bật / tắt mã giảm giá. Khách xem các mã đang áp dụng. */
@Service
public class CouponService {

    public record CouponRequest(
            @NotBlank(message = "Please enter a code") @Pattern(regexp = "^[A-Za-z0-9_-]{3,30}$", message = "Code must be 3-30 letters, digits, - or _") String code,
            @Size(max = 255) String description,
            @NotBlank(message = "Please choose a discount type") @Pattern(regexp = "PERCENT|FIXED", message = "Discount type must be PERCENT or FIXED") String discountType,
            @NotNull(message = "Please enter a discount amount") @DecimalMin(value = "0.01", message = "Discount must be greater than 0") BigDecimal discountValue,
            @DecimalMin(value = "0", message = "Invalid maximum discount") BigDecimal maxDiscount,
            @NotNull(message = "Please enter a minimum order amount") @DecimalMin(value = "0", message = "Invalid minimum order amount") BigDecimal minOrderAmount,
            @NotNull(message = "Please enter the number of uses") @Min(value = 1, message = "Number of uses must be at least 1") Integer usageLimit,
            @NotNull(message = "Please choose a start date") LocalDateTime validFrom,
            @NotNull(message = "Please choose an end date") LocalDateTime validTo) {
    }

    public record CouponDto(Long id, String code, String description, String discountType, BigDecimal discountValue, BigDecimal maxDiscount,
                            BigDecimal minOrderAmount, int usageLimit, int usedCount, LocalDateTime validFrom, LocalDateTime validTo, boolean active) {
    }

    private final CouponRepository repo;
    private final AuditService audit;

    public CouponService(CouponRepository repo, AuditService audit) {
        this.repo = repo;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<CouponDto> all() {
        return repo.findAll(Sort.by(Sort.Direction.DESC, "id")).stream().map(this::toDto).toList();
    }

    /** Các mã đang dùng được (bật, trong thời hạn, còn lượt). */
    @Transactional(readOnly = true)
    public List<CouponDto> available() {
        LocalDateTime now = LocalDateTime.now();
        return repo.findAll(Sort.by(Sort.Direction.ASC, "validTo")).stream()
                .filter(c -> c.isActive() && !now.isBefore(c.getValidFrom()) && !now.isAfter(c.getValidTo()) && c.getUsedCount() < c.getUsageLimit())
                .map(this::toDto).toList();
    }

    @Transactional
    public CouponDto create(CouponRequest r) {
        String code = r.code().trim().toUpperCase();
        if (repo.findByCodeIgnoreCase(code).isPresent()) throw AppException.conflict("Coupon code already exists");
        Coupon c = new Coupon();
        apply(c, r, code);
        c.setUsedCount(0);
        c.setActive(true);
        c = repo.save(c);
        audit.log("COUPON_CREATE", "coupon", c.getId(), null, snapshot(c));
        return toDto(c);
    }

    @Transactional
    public CouponDto update(Long id, CouponRequest r) {
        Coupon c = repo.findById(id).orElseThrow(() -> AppException.notFound("Coupon not found"));
        String code = r.code().trim().toUpperCase();
        repo.findByCodeIgnoreCase(code).filter(x -> !x.getId().equals(id)).ifPresent(x -> { throw AppException.conflict("Coupon code already exists"); });
        if (r.usageLimit() < c.getUsedCount()) throw AppException.badRequest("Number of uses cannot be lower than the number already used (" + c.getUsedCount() + ")");
        Map<String, Object> before = snapshot(c);
        apply(c, r, code);
        c = repo.save(c);
        audit.log("COUPON_UPDATE", "coupon", c.getId(), before, snapshot(c));
        return toDto(c);
    }

    @Transactional
    public CouponDto setActive(Long id, boolean active) {
        Coupon c = repo.findById(id).orElseThrow(() -> AppException.notFound("Coupon not found"));
        boolean old = c.isActive();
        c.setActive(active);
        c = repo.save(c);
        audit.log("COUPON_STATUS_CHANGE", "coupon", c.getId(), Map.of("active", old), Map.of("active", active));
        return toDto(c);
    }

    private void apply(Coupon c, CouponRequest r, String code) {
        if ("PERCENT".equals(r.discountType()) && r.discountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw AppException.badRequest("Percentage discount cannot exceed 100");
        }
        if (!r.validTo().isAfter(r.validFrom())) throw AppException.badRequest("End date must be after the start date");
        c.setCode(code);
        c.setDescription(r.description() == null || r.description().isBlank() ? null : r.description().trim());
        c.setDiscountType(r.discountType());
        c.setDiscountValue(r.discountValue());
        c.setMaxDiscount("PERCENT".equals(r.discountType()) ? r.maxDiscount() : null);
        c.setMinOrderAmount(r.minOrderAmount());
        c.setUsageLimit(r.usageLimit());
        c.setValidFrom(r.validFrom());
        c.setValidTo(r.validTo());
    }

    private Map<String, Object> snapshot(Coupon c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", c.getCode());
        m.put("type", c.getDiscountType());
        m.put("value", c.getDiscountValue());
        m.put("active", c.isActive());
        return m;
    }

    private CouponDto toDto(Coupon c) {
        return new CouponDto(c.getId(), c.getCode(), c.getDescription(), c.getDiscountType(), c.getDiscountValue(), c.getMaxDiscount(),
                c.getMinOrderAmount(), c.getUsageLimit(), c.getUsedCount(), c.getValidFrom(), c.getValidTo(), c.isActive());
    }
}
