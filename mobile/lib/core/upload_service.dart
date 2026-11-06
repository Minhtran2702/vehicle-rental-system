import 'package:dio/dio.dart';
import 'package:image_picker/image_picker.dart';

import 'api_client.dart';
import 'config.dart';

/// Chọn ảnh từ thư viện máy rồi tải lên server (POST /api/uploads). Trả về đường dẫn ảnh ("/uploads/xxx.jpg"),
/// hoặc null nếu người dùng không chọn ảnh nào.
class UploadService {
  static final _picker = ImagePicker();

  static Future<String?> pickAndUpload() async {
    final x = await _picker.pickImage(source: ImageSource.gallery, maxWidth: 1600, imageQuality: 85);
    if (x == null) return null;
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
