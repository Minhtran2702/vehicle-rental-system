import 'package:dio/dio.dart';

import '../core/api_client.dart';
import 'catalog_models.dart';

/// Tìm xe và xem chi tiết xe công khai (CV55). Chỉ có bản thật: gọi /api/vehicles.
class CatalogService {
  static Dio get _dio => ApiClient.instance.dio;

  static Future<CatalogPage> search(CatalogFilter f, {int page = 0, int size = 12}) => _call(() async {
        final res = await _dio.get('/api/vehicles', queryParameters: f.toQuery(page, size));
        return CatalogPage.fromJson(res.data['data'] as Map<String, dynamic>);
      });

  static Future<CatalogDetail> detail(String id) => _call(() async {
        final res = await _dio.get('/api/vehicles/$id');
        return CatalogDetail.fromJson(res.data['data'] as Map<String, dynamic>);
      });

  static Future<CatalogReviews> reviews(String id) => _call(() async {
        final res = await _dio.get('/api/vehicles/$id/reviews');
        return CatalogReviews.fromJson(res.data['data'] as Map<String, dynamic>);
      });

  static Future<T> _call<T>(Future<T> Function() run) async {
    try {
      return await run();
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }
}
