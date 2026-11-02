package com.vehiclerental.review;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.review.dto.ReviewDtos.CreateReviewRequest;
import com.vehiclerental.review.dto.ReviewDtos.PendingReviewDto;
import com.vehiclerental.review.dto.ReviewDtos.ReviewDto;
import com.vehiclerental.review.dto.ReviewDtos.VehicleReviews;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Đánh giá xe. Xem đánh giá của một xe là công khai (GET /api/vehicles/{id}/reviews), còn lại cần đăng nhập. */
@RestController
public class ReviewController {

    private final ReviewService service;

    public ReviewController(ReviewService service) {
        this.service = service;
    }

    @GetMapping("/api/reviews/pending")
    public ApiResponse<List<PendingReviewDto>> pending() {
        return ApiResponse.ok(service.pending());
    }

    @GetMapping("/api/reviews/mine")
    public ApiResponse<List<ReviewDto>> mine() {
        return ApiResponse.ok(service.mine());
    }

    @PostMapping("/api/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ReviewDto> create(@Valid @RequestBody CreateReviewRequest req) {
        return ApiResponse.ok("Cảm ơn bạn đã đánh giá", service.create(req));
    }

    @GetMapping("/api/vehicles/{vehicleId}/reviews")
    public ApiResponse<VehicleReviews> ofVehicle(@PathVariable UUID vehicleId) {
        return ApiResponse.ok(service.ofVehicle(vehicleId));
    }
}
