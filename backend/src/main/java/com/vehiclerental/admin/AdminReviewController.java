package com.vehiclerental.admin;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.review.ReviewService;
import com.vehiclerental.review.dto.ReviewDtos.ReviewDto;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** Admin quản lý đánh giá. GET /api/admin/reviews?q=&rating=&hidden=&page=&size= ; PUT /api/admin/reviews/{id}/hidden {"hidden":true} */
@RestController
@PreAuthorize("hasRole('ADMIN')")
@RequestMapping("/api/admin/reviews")
public class AdminReviewController {

    private final ReviewService service;

    public AdminReviewController(ReviewService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<ReviewDto>> list(@RequestParam(required = false) String q,
                                                     @RequestParam(defaultValue = "0") int rating,
                                                     @RequestParam(required = false) String hidden,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.adminList(q, rating, hidden, page, size));
    }

    @PutMapping("/{id}/hidden")
    public ApiResponse<ReviewDto> setHidden(@PathVariable UUID id, @RequestBody Map<String, Boolean> body) {
        return ApiResponse.ok(service.setHidden(id, Boolean.TRUE.equals(body.get("hidden"))));
    }
}
