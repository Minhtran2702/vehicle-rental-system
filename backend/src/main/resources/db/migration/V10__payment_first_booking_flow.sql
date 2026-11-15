-- Luồng mới: khách thanh toán xong thì đơn tự xác nhận, chủ xe không còn bước chấp nhận / từ chối.
-- Các đơn cũ đang chờ chủ xe duyệt (PENDING) được chuyển thành CONFIRMED; khách vẫn trả tiền được sau đó.
UPDATE bookings SET status = 'CONFIRMED' WHERE status = 'PENDING';
