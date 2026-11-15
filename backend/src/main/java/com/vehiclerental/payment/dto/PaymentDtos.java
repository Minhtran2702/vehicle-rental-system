package com.vehiclerental.payment.dto;

import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public final class PaymentDtos {
    private PaymentDtos() {}

    public record MethodDto(Long id, String code, String name) {
    }

    public record PayRequest(@NotBlank(message = "Please choose a payment method") String methodCode) {
    }

    /** Một giao dịch. commission = hoa hồng 10% trên giá gốc, couponCover = phần giảm giá do nền tảng chịu, ownerPayout = chủ xe thực nhận. */
    public record PaymentDto(UUID id, UUID bookingId, String vehicleName, String methodCode, String methodName, BigDecimal amount,
                             BigDecimal refundAmount, BigDecimal commission, BigDecimal couponCover, BigDecimal ownerPayout, String status, String transactionRef,
                             LocalDateTime paidAt, LocalDateTime refundedAt, LocalDateTime createdAt) {
    }

    /** Thu nhập của chủ xe: tổng đã thu, hoa hồng nền tảng và số thực nhận. */
    public record Earnings(BigDecimal totalPaid, BigDecimal totalCommission, BigDecimal totalCouponCover, BigDecimal totalPayout, int paymentCount,
                           java.util.List<PaymentDto> payments) {
    }

    /** Biên lai của đơn đã thanh toán. */
    public record Receipt(String receiptNo, LocalDateTime paidAt, UUID bookingId, String vehicleName, String licensePlate,
                          String customerName, String customerEmail, String customerPhone, String ownerName, String ownerEmail, String ownerPhone,
                          LocalDateTime pickupDatetime, LocalDateTime returnDatetime, String pickupLocation, String returnLocation,
                          BigDecimal totalDays, BigDecimal pricePerDay, BigDecimal subtotal, BigDecimal discount, String couponCode, BigDecimal tax,
                          BigDecimal totalAmount, BigDecimal refundAmount, BigDecimal securityDeposit, String methodName, String status) {
    }
}
