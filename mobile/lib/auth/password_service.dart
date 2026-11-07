import 'package:dio/dio.dart';

import '../core/api_client.dart';
import '../core/config.dart';

/// Quên / đặt lại / đổi mật khẩu. USE_MOCKS=true: giả lập, mã đúng luôn là 123456.
class PasswordService {
  /// Gửi mã về email (email chưa đăng ký thì Back-end im lặng, vẫn trả thành công).
  static Future<void> forgot(String email) async {
    if (AppConfig.useMocks) return delay();
    try {
      await ApiClient.instance.dio.post('/api/auth/forgot-password', data: {'email': email});
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }

  static Future<void> reset(String email, String code, String newPassword) async {
    if (AppConfig.useMocks) {
      await delay();
      if (code != '123456') throw Exception('Verification code is incorrect');
      return;
    }
    try {
      await ApiClient.instance.dio.post('/api/auth/reset-password', data: {'email': email, 'code': code, 'newPassword': newPassword});
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }

  static Future<void> change(String oldPassword, String newPassword) async {
    if (AppConfig.useMocks) return delay();
    try {
      await ApiClient.instance.dio.put('/api/users/me/password', data: {'oldPassword': oldPassword, 'newPassword': newPassword});
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }
}

/// Kiểm tra mật khẩu mới: 8-72 ký tự, có cả chữ và số (khớp Back-end). Trả null nếu hợp lệ.
String? validateNewPassword(String? v) {
  final p = v ?? '';
  if (p.length < 8 || p.length > 72) return 'Password must be 8 to 72 characters';
  if (!RegExp(r'[A-Za-z]').hasMatch(p) || !RegExp(r'\d').hasMatch(p)) return 'Password must contain both letters and digits';
  return null;
}
