# Test case: đặt xe, thanh toán, đánh giá, thông báo (phần của Minh)

Cột kết quả: `Pass (API)` là đã chạy thật bằng API trên máy dev; `Pass (nhìn bằng mắt)` là đã xem trên giao diện; `Chưa chạy` là còn phải kiểm tra. Danh sách này theo chức năng đã làm, chưa đối chiếu với 56 REQ trong tài liệu yêu cầu (cần ghi REQ tương ứng vào cột cuối khi có bảng REQ).

| ID | Nhóm | Test case | Các bước | Kết quả mong đợi | Kết quả | REQ |
|---|---|---|---|---|---|---|
| TC01 | Đặt xe | Kiểm tra xe trống | GET availability với giờ chưa ai đặt | available=true | Pass (API) | |
| TC02 | Đặt xe | Kiểm tra xe đã bận | Đặt 1 đơn rồi hỏi lại đúng khoảng giờ đó | available=false, có lý do | Pass (API) | |
| TC03 | Đặt xe | Báo giá | POST quote 2 ngày | Đúng ngày, tạm tính, VAT 10%, tổng | Pass (API) | |
| TC04 | Đặt xe | Báo giá có mã giảm | Quote kèm WELCOME10 | Có giảm giá, tổng giảm đúng | Pass (API) | |
| TC05 | Đặt xe | Tạo đơn hợp lệ | POST /api/bookings | Đơn PENDING, chủ xe nhận thông báo | Pass (API + web + app) | |
| TC06 | Đặt xe | Đặt trùng giờ | Đặt lại đúng khoảng đã có đơn | Báo lỗi, không tạo đơn | Pass (API) | |
| TC07 | Đặt xe | Đặt xe của chính mình | Chủ xe tự đặt xe mình | Báo lỗi | Pass (API) | |
| TC08 | Đặt xe | Giờ nhận ở quá khứ | pickup < hiện tại | 400 báo lỗi | Pass (API) | |
| TC09 | Đặt xe | Giờ trả trước giờ nhận | return <= pickup | 400 báo lỗi | Chưa chạy | |
| TC10 | Đặt xe | Xe không ACTIVE | Đặt xe đang bảo dưỡng/ẩn | Báo lỗi | Chưa chạy | |
| TC11 | Chủ xe | Chấp nhận đơn | confirm đơn PENDING | CONFIRMED, khách nhận thông báo | Pass (API + app) | |
| TC12 | Chủ xe | Từ chối đơn | reject đơn PENDING | REJECTED | Pass (API) | |
| TC13 | Chủ xe | Giao xe và hoàn thành | start rồi complete | IN_PROGRESS rồi COMPLETED | Pass (API) | |
| TC14 | Chủ xe | Nhảy bước sai | complete đơn đang PENDING | 409/400 báo lỗi | Pass (API) | |
| TC15 | Chủ xe | Người lạ đổi trạng thái | Tài khoản khác gọi confirm | 403 | Pass (API) | |
| TC16 | Thanh toán | Thanh toán đơn đã xác nhận | POST pay CASH | PAID, có mã TXN, chủ xe nhận thông báo | Pass (API + web) | |
| TC17 | Thanh toán | Thanh toán đơn chưa duyệt | pay khi PENDING | Báo lỗi | Pass (API) | |
| TC18 | Thanh toán | Thanh toán 2 lần | pay lại đơn đã trả | Báo lỗi | Pass (API) | |
| TC19 | Thanh toán | Hoa hồng | Xem earnings của chủ xe | Hoa hồng 10%, thực nhận = 90% | Pass (API) | |
| TC20 | Thanh toán | Biên lai | GET receipt đơn đã trả | Có mã giao dịch, đủ số tiền | Pass (API) | |
| TC21 | Thanh toán | Biên lai đơn chưa trả | GET receipt | 409 | Pass (API) | |
| TC22 | Thanh toán | Biên lai người lạ | Tài khoản khác xem | 403 | Chưa chạy | |
| TC23 | Huỷ đơn | Huỷ trước 48 giờ | Huỷ đơn đã trả, còn >= 48h | Hoàn 100%, payment REFUNDED | Pass (API) | |
| TC24 | Huỷ đơn | Huỷ 24 đến 48 giờ | Huỷ khi còn 37h | Hoàn 50% | Pass (API) | |
| TC25 | Huỷ đơn | Huỷ dưới 24 giờ | Huỷ khi còn 12h | Hoàn 0% | Pass (API) | |
| TC26 | Huỷ đơn | Huỷ đơn đang thuê | cancel đơn IN_PROGRESS | Báo lỗi | Chưa chạy | |
| TC27 | Đánh giá | Đánh giá chuyến đã xong | POST review sau COMPLETED | Lưu, điểm trung bình của xe cập nhật | Pass (API) | |
| TC28 | Đánh giá | Đánh giá 2 lần | Gửi lại cho cùng đơn | Báo lỗi | Pass (API) | |
| TC29 | Đánh giá | Đánh giá khi chưa xong chuyến | Đơn chưa COMPLETED | Báo lỗi | Pass (API) | |
| TC30 | Đánh giá | Đánh giá đơn người khác | Tài khoản khác gửi | 403 | Pass (API) | |
| TC31 | Đánh giá | Xem đánh giá của xe | GET công khai | Có điểm TB và danh sách | Pass (API) | |
| TC32 | Thông báo | Danh sách và số chưa đọc | GET notifications | Đúng thông báo của mình, không thấy của người khác | Pass (API) | |
| TC33 | Thông báo | Bấm nhảy tới đơn | Bấm thông báo mới trên web | Mở trang chi tiết đơn | Chưa kiểm tra bằng mắt | |
| TC34 | Thông báo | Xoá đã đọc | Bấm xoá thông báo đã đọc | Chỉ mất thông báo đã đọc | Chưa chạy | |
| TC35 | Coupon | Admin tạo/sửa/bật tắt | CRUD /api/admin/coupons | Lưu đúng | Pass (API) | |
| TC36 | Coupon | Mã hết hạn / hết lượt | Dùng mã đã hết | Báo lỗi, không giảm | Chưa chạy | |
| TC37 | Admin | Xem mọi đơn | GET /api/admin/bookings | Có phân trang, lọc theo trạng thái | Pass (API) | |
| TC38 | Admin | Người thường vào admin | Khách gọi API admin | 403 | Pass (API) | |
| TC39 | Bảo mật | Không đăng nhập | Gọi API cần đăng nhập | 401 | Pass (API) | |
| TC40 | Bảo mật | Xem đơn người khác | GET /api/bookings/{id} của người lạ | 403 | Pass (API) | |
| TC41 | Bảo mật | Che thông tin cá nhân | GET /api/users/{id}/card của người khác | CCCD, GPLX, SĐT, email bị che | Pass (API) | |
| TC42 | Giao diện | Web: Đơn của tôi 2 tab | Đăng nhập, mở Đơn của tôi | Có 2 tab, đúng dữ liệu | Pass (nhìn bằng mắt) | |
| TC43 | Giao diện | App: Đơn của tôi | Mở tab Đơn của tôi | Hiện danh sách, số đỏ khi có đơn mới | Pass (nhìn bằng mắt) | |
| TC44 | Giao diện | App: đánh giá thật | Tài khoản có chuyến COMPLETED | Hiện thẻ chờ đánh giá, gửi được | Chưa kiểm tra | |
| TC45 | Giao diện | Web: in biên lai | Bấm In / Lưu PDF | Khung in gọn, không có menu | Chưa kiểm tra | |
