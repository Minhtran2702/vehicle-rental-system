import '../core/api_client.dart';
import 'booking_models.dart';

class AdminCoupon {
  final int id, usageLimit, usedCount;
  final String code, description, discountType, validFrom, validTo;
  final int discountValue, minOrderAmount;
  final int? maxDiscount;
  final bool active;
  const AdminCoupon({
    required this.id, required this.code, required this.description, required this.discountType, required this.discountValue,
    this.maxDiscount, required this.minOrderAmount, required this.usageLimit, required this.usedCount,
    required this.validFrom, required this.validTo, required this.active,
  });

  factory AdminCoupon.fromJson(Map<String, dynamic> j) => AdminCoupon(
        id: (j['id'] as num).toInt(),
        code: j['code'],
        description: j['description'] ?? '',
        discountType: j['discountType'],
        discountValue: (j['discountValue'] as num).round(),
        maxDiscount: j['maxDiscount'] == null ? null : (j['maxDiscount'] as num).round(),
        minOrderAmount: (j['minOrderAmount'] as num).round(),
        usageLimit: (j['usageLimit'] as num).toInt(),
        usedCount: (j['usedCount'] as num).toInt(),
        validFrom: j['validFrom'],
        validTo: j['validTo'],
        active: j['active'] == true,
      );
}

/// API dành cho admin: xem mọi đơn, đổi trạng thái / huỷ đơn, quản lý coupon.
class AdminBookingService {
  static final _dio = ApiClient.instance.dio;

  static Future<List<Booking>> bookings(String status, [String q = '']) async {
    final res = await _dio.get('/api/admin/bookings', queryParameters: {
      if (status.isNotEmpty) 'status': status,
      if (q.trim().isNotEmpty) 'q': q.trim(),
      'page': 0,
      'size': 50,
    });
    return (res.data['data']['items'] as List).map((e) => Booking.fromJson(e)).toList();
  }

  static Future<List<AdminCoupon>> coupons() async {
    final res = await _dio.get('/api/admin/coupons');
    return (res.data['data'] as List).map((e) => AdminCoupon.fromJson(e)).toList();
  }

  static Future<void> saveCoupon(int? id, Map<String, dynamic> body) async {
    if (id == null) {
      await _dio.post('/api/admin/coupons', data: body);
    } else {
      await _dio.put('/api/admin/coupons/$id', data: body);
    }
  }

  static Future<void> setCouponActive(int id, bool active) async {
    await _dio.patch('/api/admin/coupons/$id/active', data: {'active': active});
  }
}
