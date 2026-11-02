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

  static Future<List<AppNoti>> list() async {
    final res = await _dio.get('/api/notifications', queryParameters: {'page': 0, 'size': 50});
    return (res.data['data']['items'] as List).map((e) => AppNoti.fromJson(e)).toList();
  }

  static Future<void> markRead(int id) => _dio.patch('/api/notifications/$id/read');
  static Future<void> markAllRead() => _dio.post('/api/notifications/read-all');
  static Future<void> deleteRead() => _dio.delete('/api/notifications/read');
}
