import '../core/api_client.dart';
import '../core/config.dart';
import 'review_models.dart';

/// Đánh giá xe. Dữ liệu giả khi USE_MOCKS=true, còn lại gọi API thật (/api/reviews/...).
class ReviewService {
  static final List<PendingReview> _pending = [
    const PendingReview(bookingId: '5001', vehicleName: 'Kia Carnival 2023', imageUrl: 'https://picsum.photos/seed/vrs11/640/400', from: '2026-10-10', to: '2026-10-13'),
    const PendingReview(bookingId: '5002', vehicleName: 'VinFast VF e34', imageUrl: 'https://picsum.photos/seed/vrs12/640/400', from: '2026-09-28', to: '2026-09-30'),
  ];

  static final List<MyReview> _mine = [
    const MyReview(id: '1', vehicleName: 'Toyota Innova 2020', rating: 5, comment: 'Clean car, friendly owner, pickup and return on time. Will rent again!', createdAt: '2026-08-15'),
    const MyReview(id: '2', vehicleName: 'Hyundai Accent 2021', rating: 4, comment: 'Good car, just slightly more fuel-hungry than described.', createdAt: '2026-07-02'),
  ];
  static int _seq = 3;

  static Future<List<PendingReview>> pending() async {
    if (!AppConfig.useMocks) {
      final res = await ApiClient.instance.dio.get('/api/reviews/pending');
      return (res.data['data'] as List).map((e) => pendingFromJson(e)).toList();
    }
    await delay();
    return List.of(_pending);
  }

  static Future<List<MyReview>> mine() async {
    if (!AppConfig.useMocks) {
      final res = await ApiClient.instance.dio.get('/api/reviews/mine');
      return (res.data['data'] as List).map((e) => myReviewFromJson(e)).toList();
    }
    await delay();
    return List.of(_mine);
  }

  /// Gửi đánh giá cho một chuyến thuê: chuyến đó chuyển từ "chờ đánh giá" sang "đánh giá của tôi".
  static Future<void> submit(String bookingId, int rating, String comment) async {
    if (!AppConfig.useMocks) {
      await ApiClient.instance.dio.post('/api/reviews', data: {'bookingId': bookingId, 'rating': rating, 'comment': comment});
      return;
    }
    await delay();
    final p = _pending.firstWhere((x) => x.bookingId == bookingId, orElse: () => throw Exception('This trip is no longer awaiting a review'));
    _pending.remove(p);
    _mine.insert(0, MyReview(
      id: '${_seq++}',
      vehicleName: p.vehicleName,
      rating: rating,
      comment: comment,
      createdAt: DateTime.now().toIso8601String().substring(0, 10),
    ));
  }
}