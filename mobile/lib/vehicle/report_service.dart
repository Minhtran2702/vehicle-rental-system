import 'package:dio/dio.dart';

import '../core/api_client.dart';
import '../core/config.dart';

/// Báo cáo xe vi phạm. Khoá = mã gửi lên Back-end, giá trị = chữ hiển thị.
const reportReasons = <String, String>{
  'FAKE_INFO': 'Information / photos do not match reality',
  'SCAM': 'Signs of fraud',
  'UNSAFE': 'Unsafe vehicle',
  'WRONG_PRICE': 'Price differs from the listing',
  'OTHER': 'Other reason',
};

class ReportService {
  static Future<void> report(String vehicleId, String reason, String description) async {
    if (AppConfig.useMocks) return delay();
    try {
      await ApiClient.instance.dio.post('/api/vehicles/$vehicleId/reports', data: {'reason': reason, 'description': description});
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }
}
