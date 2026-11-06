import 'dart:async';

import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';

import '../core/api_client.dart';
import '../core/config.dart';

/// Gửi và kiểm tra mã OTP qua số điện thoại.
/// USE_MOCKS=true: giả lập, mã đúng luôn là 123456.
/// USE_MOCKS=false: dùng Firebase Phone Auth thật (SMS gửi về điện thoại). Sau khi nhập đúng mã, [idToken] được gửi kèm
/// lúc đăng ký để Back-end kiểm tra số điện thoại là thật.
class PhoneOtp {
  static String? _verificationId;
  static int? _resendToken;

  /// idToken Firebase của số điện thoại đã xác minh (null nếu chưa xác minh hoặc đang chạy giả lập).
  static String? idToken;

  /// Chứng nhận số điện thoại đã xác minh khi dùng OTP do Back-end gửi.
  static String? otpProof;

  static String _phoneSent = '';

  /// Gửi mã về số điện thoại (dạng 0909123456).
  static Future<void> send(String phone) async {
    _phoneSent = phone;
    idToken = null;
    otpProof = null;
    if (AppConfig.useMocks) {
      await delay();
      return;
    }
    if (AppConfig.otpMode != 'firebase') {
      try {
        await ApiClient.instance.dio.post('/api/auth/otp/send', data: {'phone': phone});
      } on DioException catch (e) {
        throw Exception(errorMessage(e));
      }
      return;
    }
    final done = Completer<void>();
    await FirebaseAuth.instance.verifyPhoneNumber(
      phoneNumber: _toE164(phone),
      timeout: const Duration(seconds: 60),
      forceResendingToken: _resendToken,
      // Android đôi khi tự đọc được SMS và xác minh luôn
      verificationCompleted: (cred) async {
        try {
          final r = await FirebaseAuth.instance.signInWithCredential(cred);
          idToken = await r.user?.getIdToken();
        } catch (_) {}
      },
      verificationFailed: (e) {
        if (!done.isCompleted) done.completeError(Exception(_message(e)));
      },
      codeSent: (id, token) {
        _verificationId = id;
        _resendToken = token;
        if (!done.isCompleted) done.complete();
      },
      codeAutoRetrievalTimeout: (id) => _verificationId = id,
    );
    return done.future;
  }

  /// Trả về true nếu mã nhập đúng.
  static Future<bool> verify(String code) async {
    if (AppConfig.useMocks) {
      await delay();
      return code == '123456';
    }
    if (AppConfig.otpMode != 'firebase') {
      try {
        final res = await ApiClient.instance.dio.post('/api/auth/otp/verify', data: {'phone': _phoneSent, 'code': code});
        otpProof = res.data['data']['proof'] as String;
        return true;
      } on DioException catch (e) {
        if (e.response?.statusCode == 400 && (errorMessage(e).contains('không đúng'))) return false;
        throw Exception(errorMessage(e));
      }
    }
    if (idToken != null) return true; // đã tự xác minh
    final id = _verificationId;
    if (id == null) throw Exception('Chưa gửi mã OTP, vui lòng thử lại');
    try {
      final cred = PhoneAuthProvider.credential(verificationId: id, smsCode: code);
      final r = await FirebaseAuth.instance.signInWithCredential(cred);
      idToken = await r.user?.getIdToken();
      await FirebaseAuth.instance.signOut(); // chỉ dùng để chứng minh số điện thoại, tài khoản của hệ thống là của Back-end
      return idToken != null;
    } on FirebaseAuthException catch (e) {
      if (e.code == 'invalid-verification-code') return false;
      throw Exception(_message(e));
    }
  }

  /// 0909123456 -> +84909123456
  static String _toE164(String phone) {
    final p = phone.replaceAll(RegExp(r'[^0-9+]'), '');
    if (p.startsWith('+')) return p;
    return p.startsWith('0') ? '+84${p.substring(1)}' : '+84$p';
  }

  static String _message(FirebaseAuthException e) {
    switch (e.code) {
      case 'invalid-phone-number':
        return 'Số điện thoại không hợp lệ';
      case 'too-many-requests':
        return 'Gửi quá nhiều lần, vui lòng thử lại sau';
      case 'quota-exceeded':
        return 'Đã hết hạn mức gửi SMS của Firebase';
      case 'session-expired':
        return 'Mã OTP đã hết hạn, vui lòng gửi lại';
      default:
        return 'Không gửi được mã OTP (${e.code})';
    }
  }
}
