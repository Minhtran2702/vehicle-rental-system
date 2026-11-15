package com.vehiclerental.booking;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Mỗi phút kiểm tra: đơn đang thuê mà đã tới giờ trả xe thì tự chuyển sang hoàn thành. */
@Component
public class BookingScheduler {

    private final BookingService service;

    public BookingScheduler(BookingService service) {
        this.service = service;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 15_000)
    public void completeDueBookings() {
        service.autoCompleteDue();
        service.expireUnpaid(); // đơn chờ thanh toán quá hạn thì tự huỷ
    }
}
