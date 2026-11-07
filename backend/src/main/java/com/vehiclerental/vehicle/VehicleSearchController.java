package com.vehiclerental.vehicle;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.common.PageResponse;
import com.vehiclerental.vehicle.VehicleSearchService.Filter;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Card;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Detail;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** CV55 (REQ-G02, G03, U04, U05, U06): tìm kiếm, lọc, sắp xếp, duyệt danh mục và xem chi tiết xe. Công khai. */
@RestController
@RequestMapping("/api/vehicles")
public class VehicleSearchController {

    private final VehicleSearchService service;

    public VehicleSearchController(VehicleSearchService service) {
        this.service = service;
    }

    /**
     * sort: newest (mặc định) | price_asc | price_desc | rating.
     * from / to: "yyyy-MM-dd" hoặc "yyyy-MM-ddTHH:mm" — chỉ trả xe còn trống trong khoảng đó.
     */
    @GetMapping
    public ApiResponse<PageResponse<Card>> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Integer seats,
            @RequestParam(required = false) String transmission,
            @RequestParam(required = false) String fuelType,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        Filter f = new Filter(q, location, brandId, brand, categoryId, category, minPrice, maxPrice, seats, transmission, fuelType,
                VehicleSearchService.parse(from, false), VehicleSearchService.parse(to, true));
        return ApiResponse.ok(service.search(f, sort, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<Detail> detail(@PathVariable UUID id) {
        return ApiResponse.ok(service.detail(id));
    }
}
