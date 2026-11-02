import 'package:flutter/foundation.dart';

import '../core/api_client.dart';

class AppNoti {
  final int id;
  final String title, message, type, createdAt;
  final bool read;
  final String? refId;
  const AppNoti({required this.id, required this.title, required this.message, required this.type, required this.createdAt, required this.read, this.refId});
  factory AppNoti.fromJson(Map<String, dynamic> j) => AppNoti(
        id: (j['id'] as num).toInt(),
        title: j['title'] ?? '',
        message: j['message'] ?? '',
        type: j['type'] ?? '',
        createdAt: j['createdAt'] ?? '',
        read: j['read'] == true,
        refId: j['refId'],
      );
}

/// Thông báo trong ứng dụng (API thật).
class NotificationService {
  static final _dio = ApiClient.instance.dio;

  /// Mã các đơn đang có thông báo mới. Thanh dưới và danh sách đơn nghe giá trị này để hiện số / làm nổi bật.
  static final ValueNotifier<Set<String>> unreadRefs = ValueNotifier<Set<String>>({});

  static Future<void> refreshUnread() async {
    try {
      final items = await list();
      unreadRefs.value = {
        for (final n in items)
          if (!n.read && n.refId != null && (n.type == 'BOOKING' || n.type == 'PAYMENT')) n.refId!
      };
    } catch (_) {}
  }

  /// Mở một đơn thì coi như đã xem hết thông báo của đơn đó.
  static Future<void> markBookingRead(String bookingId) async {
    try {
      final items = await list();
      for (final n in items.where((n) => !n.read && n.refId == bookingId)) {
        await markRead(n.id);
      }
    } catch (_) {}
    await refreshUnread();
  }

  static Future<List<AppNoti>> list() async {
    final res = await _dio.get('/api/notifications', queryParameters: {'page': 0, 'size': 50});
    return (res.data['data']['items'] as List).map((e) => AppNoti.fromJson(e)).toList();
  }

  static Future<void> markRead(int id) => _dio.patch('/api/notifications/$id/read');
  static Future<void> markAllRead() => _dio.post('/api/notifications/read-all');
  static Future<void> deleteRead() => _dio.delete('/api/notifications/read');
}
