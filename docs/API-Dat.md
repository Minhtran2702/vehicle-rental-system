# API đặt xe, thanh toán, đánh giá, thông báo (phần của Đạt, Minh làm)

Base URL `http://localhost:8080` · Response `{ success, message, data, timestamp }` · Route có 🔒 cần header `Authorization: Bearer <accessToken>`.
Giờ gửi lên theo dạng `2026-12-01T09:00:00`. Id của người dùng, xe, đơn, thanh toán, đánh giá là UUID; thông báo, coupon, phương thức thanh toán là số.

## Trạng thái đơn
`PENDING` → `CONFIRMED` / `REJECTED` → `IN_PROGRESS` → `COMPLETED`. Huỷ (`CANCELLED`) được khi đơn đang `PENDING` hoặc `CONFIRMED`.
Đơn ở `PENDING`, `CONFIRMED`, `IN_PROGRESS` giữ chỗ (không đặt trùng giờ). Chỉ đặt được xe `ACTIVE`, không đặt xe của chính mình, giờ nhận phải ở tương lai.

## Cách tính giá
`số ngày = làm tròn lên (số phút / 1440), tối thiểu 1` · `tạm tính = giá/ngày × số ngày` · `giảm giá` theo coupon (PERCENT có trần `maxDiscount`, FIXED) · `VAT 10% = (tạm tính − giảm giá) × 10%` · `tổng = tạm tính − giảm giá + VAT`. Tiền cọc của xe hiển thị riêng, chủ xe thu trực tiếp.

## Đặt xe 🔒
| Method | Path | Ghi chú |
|---|---|---|
| GET | /api/bookings/availability?vehicleId&from&to | `{available, reason, busy[]}`; bỏ `from`, `to` thì chỉ trả các khoảng đã bận |
| POST | /api/bookings/quote | `{vehicleId, pickupDatetime, returnDatetime, couponCode?}` → báo giá |
| POST | /api/bookings | thêm `pickupLocation`, `returnLocation` → tạo đơn `PENDING`, báo cho chủ xe |
| GET | /api/bookings/mine | đơn tôi đặt |
| GET | /api/bookings/{id} | khách, chủ xe hoặc admin xem; người khác 403 |

## Chủ xe xử lý đơn 🔒
| Method | Path | Ghi chú |
|---|---|---|
| GET | /api/bookings/incoming | đơn gửi tới xe của tôi |
| POST | /api/bookings/{id}/confirm | `PENDING` → `CONFIRMED` |
| POST | /api/bookings/{id}/reject | `PENDING` → `REJECTED` |
| POST | /api/bookings/{id}/start | `CONFIRMED` → `IN_PROGRESS` |
| POST | /api/bookings/{id}/complete | `IN_PROGRESS` → `COMPLETED` |
Body `{ "note": "..." }` (không bắt buộc). Mỗi lần đổi trạng thái ghi lịch sử và gửi thông báo cho khách.

## Thanh toán 🔒 (mô phỏng, không qua cổng thật)
| Method | Path | Ghi chú |
|---|---|---|
| GET | /api/payment-methods | CASH, BANK_TRANSFER, CREDIT_CARD, MOMO, VNPAY |
| POST | /api/bookings/{id}/pay | `{methodCode}`; chỉ khách, đơn `CONFIRMED`/`IN_PROGRESS`, thanh toán 1 lần; trả `PAID` ngay, có mã `TXN-...` |
| GET | /api/bookings/{id}/payments | lịch sử thanh toán của đơn |
| GET | /api/payments/mine | thanh toán của tôi |
| GET | /api/payments/earnings | chủ xe: tổng thu, hoa hồng nền tảng 10%, thực nhận |
| GET | /api/bookings/{id}/receipt | biên lai; chưa thanh toán trả 409 |
Hoa hồng và tiền chủ xe nhận được tính từ (số tiền − tiền đã hoàn), không lưu trong DB.

## Huỷ đơn và hoàn tiền 🔒
| Method | Path | Ghi chú |
|---|---|---|
| GET | /api/bookings/{id}/cancel-preview | `{paid, refundPercent, paidAmount, refundAmount, policy}` |
| POST | /api/bookings/{id}/cancel | `{note?}` |
Khách huỷ: còn ≥ 48 giờ tới giờ nhận hoàn 100%, 24–48 giờ hoàn 50%, dưới 24 giờ hoàn 0%. Chủ xe hoặc admin huỷ luôn hoàn 100%. Có hoàn tiền thì thanh toán chuyển `REFUNDED`; coupon đã dùng được trả lại lượt.

## Đánh giá
| Method | Path | Ghi chú |
|---|---|---|
| GET 🔒 | /api/reviews/pending | chuyến `COMPLETED` tôi chưa đánh giá |
| GET 🔒 | /api/reviews/mine | đánh giá tôi đã viết |
| POST 🔒 | /api/reviews | `{bookingId, rating 1-5, comment?}`; chỉ khách của đơn, đơn `COMPLETED`, mỗi đơn 1 lần |
| GET | /api/vehicles/{vehicleId}/reviews | công khai: `{averageRating, totalReviews, reviews[]}` |

## Thông báo 🔒
| Method | Path | Ghi chú |
|---|---|---|
| GET | /api/notifications?page&size | mới nhất trước; có `refId` (id đơn) để nhảy tới đơn |
| GET | /api/notifications/unread-count | `{count}` |
| PATCH | /api/notifications/{id}/read | đánh dấu đã đọc |
| POST | /api/notifications/read-all | đọc tất cả |
| DELETE | /api/notifications/read | xoá thông báo đã đọc của tôi (không khôi phục) |

## Coupon
| Method | Path | Ghi chú |
|---|---|---|
| GET 🔒 | /api/coupons/available | mã đang dùng được |
| GET/POST 🔒 ADMIN | /api/admin/coupons | danh sách / tạo |
| PUT, PATCH 🔒 ADMIN | /api/admin/coupons/{id}, /{id}/active | sửa / bật tắt |
Mã mẫu: `WELCOME10`, `SUMMER20`, `SAVE100K`.

## Admin 🔒 ADMIN
`GET /api/admin/bookings?status&page&size` xem mọi đơn.

## Phân quyền dữ liệu
Đơn, thanh toán, biên lai: chỉ khách của đơn, chủ xe và admin. `GET /api/users/{id}/card` trả thông tin người khác đã che CCCD, GPLX, số điện thoại, email. Lỗi thường gặp: 400 dữ liệu sai, 401 chưa đăng nhập, 403 không đủ quyền, 404 không có, 409 sai trạng thái.
