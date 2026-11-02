-- CV68: hoàn tiền khi huỷ đơn. Giữ nguyên bảng cũ, chỉ thêm 2 cột vào payments.
ALTER TABLE payments ADD COLUMN refund_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN refunded_at timestamp;
