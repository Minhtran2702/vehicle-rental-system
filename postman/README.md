# Postman
Import `VehicleRental.postman_collection.json`. Biến nằm trong collection (không cần environment riêng): `baseUrl`, email/mật khẩu test, `vehicleId` (điền id xe ACTIVE), `pickup`/`return`.

Chạy theo thứ tự thư mục:
1. Đăng nhập (khách + chủ xe): token tự lưu vào `customerToken`, `ownerToken`.
2. Đặt xe: tạo đơn xong `bookingId` tự lưu.
3. Chủ xe duyệt (chấp nhận → giao xe → hoàn thành).
4. Thanh toán và biên lai (đơn phải ở trạng thái CONFIRMED hoặc IN_PROGRESS).
5. Huỷ đơn và hoàn tiền (chính sách 100/50/0 theo giờ nhận xe).
6. Đánh giá (đơn COMPLETED).
7. Thông báo.
8. Admin.

Chỉ chạy "Từ chối" hoặc "Huỷ đơn" trên đơn mới, vì đơn đã huỷ/từ chối không đổi trạng thái được nữa.
