/// Một chuyến thuê đã hoàn thành mà khách chưa đánh giá.
class PendingReview {
  final String bookingId;
  final String vehicleName;
  final String imageUrl;
  final String from;
  final String to;

  const PendingReview({
    required this.bookingId,
    required this.vehicleName,
    required this.imageUrl,
    required this.from,
    required this.to,
  });
}

/// Một đánh giá khách đã viết.
class MyReview {
  final String id;
  final String vehicleName;
  final int rating; // 1 đến 5 sao
  final String comment;
  final String createdAt;

  const MyReview({
    required this.id,
    required this.vehicleName,
    required this.rating,
    required this.comment,
    required this.createdAt,
  });
}

String _day(String iso) => iso.length >= 10 ? '${iso.substring(8, 10)}/${iso.substring(5, 7)}/${iso.substring(0, 4)}' : iso;

PendingReview pendingFromJson(Map<String, dynamic> j) => PendingReview(
      bookingId: j['bookingId'],
      vehicleName: j['vehicleName'] ?? '',
      imageUrl: j['imageUrl'] ?? '',
      from: _day(j['pickupDatetime'] ?? ''),
      to: _day(j['returnDatetime'] ?? ''),
    );

MyReview myReviewFromJson(Map<String, dynamic> j) => MyReview(
      id: j['id'],
      vehicleName: j['vehicleName'] ?? '',
      rating: (j['rating'] as num).toInt(),
      comment: j['comment'] ?? '',
      createdAt: _day(j['createdAt'] ?? ''),
    );
