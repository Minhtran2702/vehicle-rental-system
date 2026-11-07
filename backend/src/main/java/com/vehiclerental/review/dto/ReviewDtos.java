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
            @NotNull(message = "Please choose the booking to review") UUID bookingId,
            @NotNull(message = "Please choose a star rating") @Min(value = 1, message = "Star rating must be from 1 to 5") @Max(value = 5, message = "Star rating must be from 1 to 5") Integer rating,
            @Size(max = 1000, message = "Review is limited to 1000 characters") String comment) {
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
