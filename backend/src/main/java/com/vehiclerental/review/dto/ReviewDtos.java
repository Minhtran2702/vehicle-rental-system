package com.vehiclerental.review.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.UUID;

public final class ReviewDtos {
    private ReviewDtos() {}

    public record CreateReviewRequest(
            @NotNull(message = "Vui lòng chọn đơn cần đánh giá") UUID bookingId,
            @NotNull(message = "Vui lòng chọn số sao") @Min(value = 1, message = "Số sao từ 1 đến 5") @Max(value = 5, message = "Số sao từ 1 đến 5") Integer rating,
            @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự") String comment) {
    }

    /** Chuyến đã hoàn thành nhưng tôi chưa đánh giá. */
    public record PendingReviewDto(UUID bookingId, UUID vehicleId, String vehicleName, String imageUrl,
                                   LocalDateTime pickupDatetime, LocalDateTime returnDatetime) {
    }

    public record ReviewDto(UUID id, UUID bookingId, UUID vehicleId, String vehicleName, String customerName,
                            int rating, String comment, LocalDateTime createdAt, boolean hidden) {
    }

    /** Điểm tổng hợp của một xe + danh sách đánh giá. */
    public record VehicleReviews(double averageRating, int totalReviews, java.util.List<ReviewDto> reviews) {
    }
}
