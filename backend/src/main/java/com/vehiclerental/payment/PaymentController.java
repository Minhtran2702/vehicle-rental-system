package com.vehiclerental.payment;

import com.vehiclerental.common.ApiResponse;
import com.vehiclerental.payment.dto.PaymentDtos.Earnings;
import com.vehiclerental.payment.dto.PaymentDtos.MethodDto;
import com.vehiclerental.payment.dto.PaymentDtos.PayRequest;
import com.vehiclerental.payment.dto.PaymentDtos.PaymentDto;
import com.vehiclerental.payment.dto.PaymentDtos.Receipt;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Thanh toán đơn đặt xe. Tất cả cần đăng nhập. */
@RestController
public class PaymentController {

    private final PaymentService service;

    public PaymentController(PaymentService service) {
        this.service = service;
    }

    @GetMapping("/api/payment-methods")
    public ApiResponse<List<MethodDto>> methods() {
        return ApiResponse.ok(service.methods());
    }

    @PostMapping("/api/bookings/{id}/pay")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<PaymentDto> pay(@PathVariable UUID id, @Valid @RequestBody PayRequest req) {
        return ApiResponse.ok("Thanh toán thành công", service.pay(id, req.methodCode()));
    }

    @GetMapping("/api/bookings/{id}/payments")
    public ApiResponse<List<PaymentDto>> ofBooking(@PathVariable UUID id) {
        return ApiResponse.ok(service.ofBooking(id));
    }

    @GetMapping("/api/bookings/{id}/receipt")
    public ApiResponse<Receipt> receipt(@PathVariable UUID id) {
        return ApiResponse.ok(service.receipt(id));
    }

    @GetMapping("/api/payments/mine")
    public ApiResponse<List<PaymentDto>> mine() {
        return ApiResponse.ok(service.mine());
    }

    @GetMapping("/api/payments/earnings")
    public ApiResponse<Earnings> earnings() {
        return ApiResponse.ok(service.earnings());
    }
}
