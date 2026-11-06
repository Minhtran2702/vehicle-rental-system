import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../core/api_client.dart';
import 'catalog_models.dart';

/// CV69: xe yêu thích. Giữ tập mã xe đã thả tim để mọi nút trái tim trên các màn hình cùng cập nhật.
class FavoriteStore {
  static Dio get _dio => ApiClient.instance.dio;

  /// Mã các xe đã yêu thích của tài khoản đang đăng nhập.
  static final ValueNotifier<Set<String>> ids = ValueNotifier<Set<String>>({});

  static String? _owner; // danh sách đang là của tài khoản nào
  static bool _loading = false;

  /// Tải danh sách mã xe một lần cho mỗi tài khoản; đăng xuất (userId null) thì xoá sạch.
  static Future<void> ensureLoaded(String? userId) async {
    if (userId == null) {
      _owner = null;
      if (ids.value.isNotEmpty) ids.value = <String>{};
      return;
    }
    if (_owner == userId || _loading) return;
    _owner = userId;
    _loading = true;
    try {
      final res = await _dio.get('/api/favorites/ids');
      ids.value = (res.data['data'] as List).map((e) => e as String).toSet();
    } catch (_) {
      _owner = null; // lần sau thử lại
    } finally {
      _loading = false;
    }
  }

  /// Thả / bỏ tim. Đổi giao diện ngay, lỗi thì trả về như cũ và ném lỗi.
  static Future<void> toggle(String vehicleId) async {
    final was = ids.value.contains(vehicleId);
    final next = {...ids.value};
    was ? next.remove(vehicleId) : next.add(vehicleId);
    ids.value = next;
    try {
      if (was) {
        await _dio.delete('/api/favorites/$vehicleId');
      } else {
        await _dio.post('/api/favorites/$vehicleId');
      }
    } on DioException catch (e) {
      final back = {...ids.value};
      was ? back.add(vehicleId) : back.remove(vehicleId);
      ids.value = back;
      throw Exception(errorMessage(e));
    }
  }

  /// Các xe yêu thích (thả sau hiện trước).
  static Future<List<CatalogCard>> list() async {
    try {
      final res = await _dio.get('/api/favorites');
      return (res.data['data'] as List).map((e) => CatalogCard.fromJson(e as Map<String, dynamic>)).toList();
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }
}
