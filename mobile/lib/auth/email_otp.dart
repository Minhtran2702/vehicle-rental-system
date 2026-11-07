import 'package:dio/dio.dart';

import '../core/api_client.dart';
import '../core/config.dart';

/// Gửi và kiểm tra mã xác minh gửi về email.
/// USE_MOCKS=true: giả lập, mã đúng luôn là 123456.
/// USE_MOCKS=false: Back-end gửi mã 6 số vào hộp thư (hoặc in ra console của Back-end nếu chưa cấu hình Gmail).
class EmailOtp {
  /// Chứng nhận email đã xác minh, gửi kèm lúc đăng ký.
  static String? otpProof;

  static String _emailSent = '';

  static Future<void> send(String email) async {
    _emailSent = email;
    otpProof = null;
    if (AppConfig.useMocks) {
      await delay();
      return;
    }
    try {
      await ApiClient.instance.dio.post('/api/auth/otp/send', data: {'email': email});
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }

  /// Trả về true nếu mã nhập đúng.
  static Future<bool> verify(String code) async {
    if (AppConfig.useMocks) {
      await delay();
      return code == '123456';
    }
    try {
      final res = await ApiClient.instance.dio.post('/api/auth/otp/verify', data: {'email': _emailSent, 'code': code});
      otpProof = res.data['data']['proof'] as String;
      return true;
    } on DioException catch (e) {
      if (e.response?.statusCode == 400 && errorMessage(e).contains('is incorrect')) return false;
      throw Exception(errorMessage(e));
    }
  }
}
