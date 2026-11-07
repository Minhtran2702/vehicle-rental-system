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
        throw NotCarException((best * 100).round());
      }
    } finally {
      await labeler.close();
    }
  }

  /// Chọn NHIỀU ảnh một lúc (tối đa maxCount). Ảnh nào không đạt (không phải ô tô, lỗi tải) thì ghi vào errors, các ảnh còn lại vẫn được tải.
  static Future<UploadBatch> pickManyAndUpload({bool carOnly = false, int maxCount = 10}) async {
    final picked = await _picker.pickMultiImage(maxWidth: 1600, imageQuality: 85);
    final batch = UploadBatch();
    for (final x in picked.take(maxCount)) {
      try {
        if (carOnly) await _requireCar(x.path, x.name);
        batch.urls.add(await _upload(x));
      } catch (e) {
        batch.rejected.add(RejectedPhoto(
          name: x.name,
          path: x.path,
          percent: e is NotCarException ? e.percent : null,
          message: e is NotCarException ? 'Không giống ô tô' : errorMessage(e),
        ));
      }
    }
    batch.skipped = picked.length > maxCount ? picked.length - maxCount : 0;
    return batch;
  }

  static Future<String> _upload(XFile x) async {
    if (AppConfig.useMocks) return 'https://picsum.photos/seed/${DateTime.now().millisecondsSinceEpoch}/800/600';
    try {
      final form = FormData.fromMap({'file': await MultipartFile.fromFile(x.path, filename: x.name)});
      final res = await ApiClient.instance.dio.post('/api/uploads', data: form);
      return res.data['data']['url'] as String;
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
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

/// Ảnh bị loại: không giống ô tô (percent có giá trị) hoặc lỗi khác (message).
class RejectedPhoto {
  final String name, path, message;
  final int? percent;
  const RejectedPhoto({required this.name, required this.path, required this.message, this.percent});
}

/// Ảnh không đủ giống ô tô.
class NotCarException implements Exception {
  final int percent;
  const NotCarException(this.percent);
  @override
  String toString() => 'Ảnh chỉ giống ô tô $percent%';
}

/// Kết quả chọn nhiều ảnh: đường dẫn các ảnh đã tải lên, các ảnh bị loại và số ảnh bị bỏ qua vì vượt giới hạn.
class UploadBatch {
  final List<String> urls = [];
  final List<RejectedPhoto> rejected = [];
  int skipped = 0;
}
