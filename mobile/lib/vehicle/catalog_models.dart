/// Xe trong danh mục công khai (CV55): thẻ xe, chi tiết xe, bộ lọc. Khớp /api/vehicles của Back-end.

const transmissionNames = {'AUTO': 'Automatic', 'MANUAL': 'Manual'};
const fuelNames = {'GASOLINE': 'Gasoline', 'DIESEL': 'Diesel', 'ELECTRIC': 'Electric', 'HYBRID': 'Hybrid'};

class CatalogCard {
  final String id;
  final String name;
  final String brand;
  final String category;
  final int seats;
  final String transmission;
  final String fuelType;
  final int pricePerDay;
  final String? imageUrl;
  final double rating;
  final int reviewCount;

  const CatalogCard({
    required this.id,
    required this.name,
    required this.brand,
    required this.category,
    required this.seats,
    required this.transmission,
    required this.fuelType,
    required this.pricePerDay,
    this.imageUrl,
    this.rating = 0,
    this.reviewCount = 0,
  });

  factory CatalogCard.fromJson(Map<String, dynamic> j) => CatalogCard(
        id: j['id'] as String,
        name: j['name'] as String,
        brand: j['brand'] as String,
        category: j['category'] as String,
        seats: (j['seats'] as num).toInt(),
        transmission: j['transmission'] as String,
        fuelType: j['fuelType'] as String,
        pricePerDay: (j['pricePerDay'] as num).toInt(),
        imageUrl: j['imageUrl'] as String?,
        rating: (j['rating'] as num?)?.toDouble() ?? 0,
        reviewCount: (j['reviewCount'] as num?)?.toInt() ?? 0,
      );
}

class CatalogPage {
  final List<CatalogCard> items;
  final int page;
  final int totalPages;
  final int totalItems;
  const CatalogPage(this.items, this.page, this.totalPages, this.totalItems);

  factory CatalogPage.fromJson(Map<String, dynamic> j) => CatalogPage(
        (j['items'] as List).map((e) => CatalogCard.fromJson(e as Map<String, dynamic>)).toList(),
        (j['page'] as num).toInt(),
        (j['totalPages'] as num).toInt(),
        (j['totalItems'] as num).toInt(),
      );
}

class CatalogDetail {
  final String id;
  final String name;
  final String category;
  final String transmission;
  final String fuelType;
  final int seats;
  final int year;
  final int mileage;
  final String? color;
  final String? licensePlate;
  final int pricePerDay;
  final int securityDeposit;
  final String? description;
  final String status;
  final double rating;
  final int reviewCount;
  final List<String> images;
  final List<String> features;
  final double? latitude;
  final double? longitude;
  final String? address;
  final String? ownerId;
  final String? ownerName;

  const CatalogDetail({
    required this.id,
    required this.name,
    required this.category,
    required this.transmission,
    required this.fuelType,
    required this.seats,
    required this.year,
    required this.mileage,
    this.color,
    this.licensePlate,
    required this.pricePerDay,
    required this.securityDeposit,
    this.description,
    required this.status,
    this.rating = 0,
    this.reviewCount = 0,
    this.images = const [],
    this.features = const [],
    this.latitude,
    this.longitude,
    this.address,
    this.ownerId,
    this.ownerName,
  });

  factory CatalogDetail.fromJson(Map<String, dynamic> j) {
    final loc = j['location'] as Map<String, dynamic>?;
    final owner = j['owner'] as Map<String, dynamic>?;
    return CatalogDetail(
      id: j['id'] as String,
      name: j['name'] as String,
      category: j['category'] as String,
      transmission: j['transmission'] as String,
      fuelType: j['fuelType'] as String,
      seats: (j['seats'] as num).toInt(),
      year: (j['year'] as num).toInt(),
      mileage: (j['mileage'] as num).toInt(),
      color: j['color'] as String?,
      licensePlate: j['licensePlate'] as String?,
      pricePerDay: (j['pricePerDay'] as num).toInt(),
      securityDeposit: (j['securityDeposit'] as num).toInt(),
      description: j['description'] as String?,
      status: j['status'] as String,
      rating: (j['rating'] as num?)?.toDouble() ?? 0,
      reviewCount: (j['reviewCount'] as num?)?.toInt() ?? 0,
      images: ((j['images'] as List?) ?? []).map((e) => (e as Map<String, dynamic>)['imageUrl'] as String).toList(),
      features: ((j['features'] as List?) ?? []).map((e) => e as String).toList(),
      latitude: (loc?['latitude'] as num?)?.toDouble(),
      longitude: (loc?['longitude'] as num?)?.toDouble(),
      address: loc?['address'] as String?,
      ownerId: owner?['id'] as String?,
      ownerName: owner?['name'] as String?,
    );
  }
}

class CatalogReview {
  final String customerName;
  final int rating;
  final String? comment;
  final String createdAt;
  const CatalogReview(this.customerName, this.rating, this.comment, this.createdAt);

  factory CatalogReview.fromJson(Map<String, dynamic> j) => CatalogReview(
        j['customerName'] as String? ?? 'Customer',
        (j['rating'] as num).toInt(),
        j['comment'] as String?,
        (j['createdAt'] as String).substring(0, 10),
      );
}

class CatalogReviews {
  final double average;
  final int total;
  final List<CatalogReview> reviews;
  const CatalogReviews(this.average, this.total, this.reviews);

  factory CatalogReviews.fromJson(Map<String, dynamic> j) => CatalogReviews(
        (j['averageRating'] as num).toDouble(),
        (j['totalReviews'] as num).toInt(),
        ((j['reviews'] as List?) ?? []).map((e) => CatalogReview.fromJson(e as Map<String, dynamic>)).toList(),
      );
}

/// Điều kiện tìm xe. Trường nào null thì không lọc.
class CatalogFilter {
  final String q;
  final String? category;
  final String? brand;
  final int? minPrice;
  final int? maxPrice;
  final int? seats;
  final String? transmission;
  final String? fuelType;
  final DateTime? from;
  final DateTime? to;
  final String sort; // newest | price_asc | price_desc | rating

  const CatalogFilter({
    this.q = '',
    this.category,
    this.brand,
    this.minPrice,
    this.maxPrice,
    this.seats,
    this.transmission,
    this.fuelType,
    this.from,
    this.to,
    this.sort = 'newest',
  });

  /// Số điều kiện lọc đang bật (không tính từ khoá và cách sắp xếp).
  int get activeCount => [category, brand, minPrice, maxPrice, seats, transmission, fuelType]
      .where((e) => e != null)
      .length +
      (from != null && to != null ? 1 : 0);

  CatalogFilter copyWith({
    String? q,
    String? sort,
  }) =>
      CatalogFilter(
        q: q ?? this.q,
        category: category,
        brand: brand,
        minPrice: minPrice,
        maxPrice: maxPrice,
        seats: seats,
        transmission: transmission,
        fuelType: fuelType,
        from: from,
        to: to,
        sort: sort ?? this.sort,
      );

  static String _d(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  Map<String, dynamic> toQuery(int page, int size) => {
        if (q.trim().isNotEmpty) 'q': q.trim(),
        if (category != null) 'category': category,
        if (brand != null) 'brand': brand,
        if (minPrice != null) 'minPrice': minPrice,
        if (maxPrice != null) 'maxPrice': maxPrice,
        if (seats != null) 'seats': seats,
        if (transmission != null) 'transmission': transmission,
        if (fuelType != null) 'fuelType': fuelType,
        if (from != null && to != null) ...{'from': _d(from!), 'to': _d(to!)},
        'sort': sort,
        'page': page,
        'size': size,
      };
}
