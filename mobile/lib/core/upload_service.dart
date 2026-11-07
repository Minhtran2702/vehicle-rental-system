import 'package:dio/dio.dart';
import 'package:google_mlkit_image_labeling/google_mlkit_image_labeling.dart';
import 'package:image_picker/image_picker.dart';

import 'api_client.dart';
import 'config.dart';

/// Chọn ảnh từ thư viện máy rồi tải lên server (POST /api/uploads). Trả về đường dẫn ảnh ("/uploads/xxx.jpg"),
/// hoặc null nếu người dùng không chọn ảnh nào.
class UploadService {
  static final _picker = ImagePicker();

  /// Ảnh xe phải giống ô tô từ mức này trở lên (0..1) mới được tải lên.
  static const carMinConfidence = 0.65;
  static const _carLabels = {
    'car', 'sports car', 'supercar', 'suv', 'sedan', 'coupe', 'hatchback', 'minivan', 'van', 'taxi', 'limousine',
    'jeep', 'pickup truck', 'truck', 'station wagon', 'convertible', 'crossover', 'compact car',
  };

  /// Nhận diện ngay trên máy (Google ML Kit): lấy độ tin cậy cao nhất của các nhãn xe hơi, thấp hơn ngưỡng thì báo lỗi.
  static Future<void> _requireCar(String path, String name) async {
    final labeler = ImageLabeler(options: ImageLabelerOptions(confidenceThreshold: 0.05));
    try {
      final labels = await labeler.processImage(InputImage.fromFilePath(path));
      var best = 0.0;
      for (final l in labels) {
        if (_carLabels.contains(l.label.toLowerCase()) && l.confidence > best) best = l.confidence;
      }
      if (best < carMinConfidence) {
        throw Exception('Ảnh chỉ giống ô tô ${(best * 100).round()}% (cần từ ${(carMinConfidence * 100).round()}% trở lên). Hãy chọn ảnh chụp rõ chiếc xe.');
      }
    } finally {
      await labeler.close();
    }
  }

  /// carOnly = true (ảnh xe): chỉ nhận ảnh được nhận diện là ô tô.
  static Future<String?> pickAndUpload({bool carOnly = false}) async {
    final x = await _picker.pickImage(source: ImageSource.gallery, maxWidth: 1600, imageQuality: 85);
    if (x == null) return null;
    if (carOnly) await _requireCar(x.path, x.name);
    if (AppConfig.useMocks) return 'https://picsum.photos/seed/${DateTime.now().millisecondsSinceEpoch}/800/600';
    try {
      final form = FormData.fromMap({'file': await MultipartFile.fromFile(x.path, filename: x.name)});
      final res = await ApiClient.instance.dio.post('/api/uploads', data: form);
      return res.data['data']['url'] as String;
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }
}
