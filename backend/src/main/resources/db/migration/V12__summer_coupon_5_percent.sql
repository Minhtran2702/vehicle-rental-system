-- Mã SUMMER20 giảm quá nhiều: hạ từ 20% xuống 5% (vẫn tối đa 500,000 VND).
UPDATE coupons SET discount_value = 5, description = '5% off, up to 500,000 VND' WHERE code = 'SUMMER20';

-- Đơn mẫu đã tạo ở V11 (mã giao dịch dài 16 ký tự) thì tính lại cho khớp mức 5%; đơn thật của người dùng giữ nguyên.
UPDATE payments p SET amount = (b.subtotal - least(round(b.subtotal * 5 / 100), c.max_discount)) + round((b.subtotal - least(round(b.subtotal * 5 / 100), c.max_discount)) * 0.10)
  FROM bookings b JOIN coupons c ON c.id = b.coupon_id
 WHERE p.booking_id = b.id AND c.code = 'SUMMER20' AND length(p.transaction_ref) = 16;

UPDATE bookings b SET discount = least(round(b.subtotal * 5 / 100), c.max_discount),
       tax = round((b.subtotal - least(round(b.subtotal * 5 / 100), c.max_discount)) * 0.10),
       total_amount = (b.subtotal - least(round(b.subtotal * 5 / 100), c.max_discount)) + round((b.subtotal - least(round(b.subtotal * 5 / 100), c.max_discount)) * 0.10)
  FROM coupons c
 WHERE c.id = b.coupon_id AND c.code = 'SUMMER20'
   AND EXISTS (SELECT 1 FROM payments p WHERE p.booking_id = b.id AND length(p.transaction_ref) = 16);
