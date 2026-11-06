import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'auth/auth_provider.dart';
import 'core/config.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (!AppConfig.useMocks) {
    try {
      await Firebase.initializeApp(); // cần file android/app/google-services.json
    } catch (_) {
      // chưa cấu hình Firebase: app vẫn chạy, chỉ gửi OTP thật là báo lỗi
    }
  }
  runApp(
    ChangeNotifierProvider(
      create: (_) => AuthProvider()..init(),
      child: const CarRentalApp(),
    ),
  );
}
