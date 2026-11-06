import '../core/api_client.dart';
import 'booking_models.dart';

/// Đơn đặt xe của khách. Chỉ gọi API thật (không có dữ liệu giả).
/// Chạy với: --dart-define=USE_MOCKS=false
class BookingService {
  static final _dio = ApiClient.instance.dio;

  static Future<List<Booking>> mine() async {
    final res = await _dio.get('/api/bookings/mine');
    return (res.data['data'] as List).map((e) => Booking.fromJson(e)).toList();
  }

  static Future<Booking> get(String id) async {
    final res = await _dio.get('/api/bookings/$id');
    return Booking.fromJson(res.data['data']);
  }

  static Future<List<PayMethod>> payMethods() async {
    final res = await _dio.get('/api/payment-methods');
    return (res.data['data'] as List).map((e) => PayMethod.fromJson(e)).toList();
  }

  static Future<List<Payment>> payments(String bookingId) async {
    final res = await _dio.get('/api/bookings/$bookingId/payments');
    return (res.data['data'] as List).map((e) => Payment.fromJson(e)).toList();
  }

  static Future<void> pay(String bookingId, String methodCode) async {
    await _dio.post('/api/bookings/$bookingId/pay', data: {'methodCode': methodCode});
  }

  static Future<CancelPreview> cancelPreview(String id) async {
    final res = await _dio.get('/api/bookings/$id/cancel-preview');
    return CancelPreview.fromJson(res.data['data']);
  }

  static Future<void> cancel(String id) async {
    await _dio.post('/api/bookings/$id/cancel', data: {'note': null});
  }

  /// Chỉ lấy lịch bận của xe (không kiểm tra khoảng giờ cụ thể).
  static Future<Availability> busyOf(String vehicleId) async {
    final res = await _dio.get('/api/bookings/availability', queryParameters: {'vehicleId': vehicleId});
    return Availability.fromJson(res.data['data']);
  }

  static Future<Availability> availability(String vehicleId, String from, String to) async {
    final res = await _dio.get('/api/bookings/availability', queryParameters: {'vehicleId': vehicleId, 'from': from, 'to': to});
    return Availability.fromJson(res.data['data']);
  }

  static Future<Quote> quote(String vehicleId, String from, String to, String? coupon) async {
    final res = await _dio.post('/api/bookings/quote', data: {
      'vehicleId': vehicleId, 'pickupDatetime': from, 'returnDatetime': to, 'couponCode': coupon,
    });
    return Quote.fromJson(res.data['data']);
  }

  /// Trả về id đơn vừa tạo.
  static Future<String> create(String vehicleId, String from, String to, String pickup, String ret, String? coupon) async {
    final res = await _dio.post('/api/bookings', data: {
      'vehicleId': vehicleId, 'pickupDatetime': from, 'returnDatetime': to,
      'pickupLocation': pickup, 'returnLocation': ret, 'couponCode': coupon,
    });
    return res.data['data']['id'] as String;
  }

  // ---- phía chủ xe ----
  static Future<List<Booking>> incoming() async {
    final res = await _dio.get('/api/bookings/incoming');
    return (res.data['data'] as List).map((e) => Booking.fromJson(e)).toList();
  }

  /// action: confirm | reject | start | complete | cancel
  static Future<void> ownerAction(String id, String action) async {
    await _dio.post('/api/bookings/$id/$action', data: {'note': null});
  }
}
