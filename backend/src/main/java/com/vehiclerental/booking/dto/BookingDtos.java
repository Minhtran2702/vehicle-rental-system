package com.vehiclerental.booking.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public final class BookingDtos {
    private BookingDtos() {}

    /** Xem giá tạm tính (chưa tạo đơn). */
    public record QuoteRequest(
            @NotNull(message = "Please choose a vehicle") UUID vehicleId,
            @NotNull(message = "Please choose a pickup time") LocalDateTime pickupDatetime,
            @NotNull(message = "Please choose a return time") LocalDateTime returnDatetime,
            @Size(max = 30) String couponCode) {
    }

    /** Tạo đơn đặt xe. */
    public record CreateBookingRequest(
            @NotNull(message = "Please choose a vehicle") UUID vehicleId,
            @NotNull(message = "Please choose a pickup time") LocalDateTime pickupDatetime,
            @NotNull(message = "Please choose a return time") LocalDateTime returnDatetime,
            @Size(max = 255) String pickupLocation,
            @Size(max = 255) String returnLocation,
            @Size(max = 30) String couponCode) {
    }

    /** Kết quả tính giá. securityDeposit là tiền cọc, KHÔNG nằm trong totalAmount. */
    public record Quote(
            UUID vehicleId,
            String vehicleName,
            String imageUrl,
            BigDecimal pricePerDay,
            BigDecimal totalDays,
            BigDecimal subtotal,
            String couponCode,
            BigDecimal discount,
            BigDecimal tax,
            BigDecimal totalAmount,
            BigDecimal securityDeposit,
            /** Lý do mã giảm giá không dùng được (null nếu không nhập mã hoặc mã dùng được). Mã sai chỉ không giảm giá. */
            String couponNote) {
    }

    /** Ghi chú khi đổi trạng thái (ví dụ lý do từ chối), không bắt buộc. */
    public record StatusActionRequest(@Size(max = 500) String note) {
    }

    /** Xem trước khi huỷ: nếu huỷ bây giờ thì hoàn bao nhiêu. */
    public record CancelPreview(boolean paid, int refundPercent, BigDecimal paidAmount, BigDecimal refundAmount, String policy) {
    }

    public record BusyPeriod(LocalDateTime from, LocalDateTime to) {
    }

    /** available = false thì reason nói rõ vì sao. */
    public record Availability(boolean available, String reason, List<BusyPeriod> busy) {
    }

    public record StatusHistoryDto(String status, String note, LocalDateTime at) {
    }

    public record BookingDto(
            UUID id,
            UUID vehicleId,
            String vehicleName,
            String imageUrl,
            UUID customerId,
            String customerName,
            String customerPhone,
            String ownerName,
            String ownerPhone,
            LocalDateTime pickupDatetime,
            LocalDateTime returnDatetime,
            String pickupLocation,
            String returnLocation,
            BigDecimal totalDays,
            BigDecimal subtotal,
            BigDecimal discount,
            BigDecimal tax,
            BigDecimal totalAmount,
            BigDecimal securityDeposit,
            String couponCode,
            String status,
            LocalDateTime createdAt,
            List<StatusHistoryDto> history) {
    }
}
