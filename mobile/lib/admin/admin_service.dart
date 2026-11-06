import 'package:dio/dio.dart';

import '../core/api_client.dart';

/// CV63: thống kê tổng quan và quản lý người dùng (admin).
class MonthStat {
  final String month;
  final int bookings, revenue;
  const MonthStat(this.month, this.bookings, this.revenue);
}

class TopVehicle {
  final String id, name;
  final int bookings;
  const TopVehicle(this.id, this.name, this.bookings);
}

class AdminStats {
  final int totalUsers, customers, lockedUsers, totalVehicles, activeVehicles, totalBookings, revenue, commission;
  final Map<String, int> byStatus;
  final List<MonthStat> monthly;
  final List<TopVehicle> top;
  const AdminStats({
    required this.totalUsers, required this.customers, required this.lockedUsers, required this.totalVehicles,
    required this.activeVehicles, required this.totalBookings, required this.revenue, required this.commission,
    required this.byStatus, required this.monthly, required this.top,
  });

  static int _i(dynamic v) => v == null ? 0 : (v as num).round();

  factory AdminStats.fromJson(Map<String, dynamic> j) => AdminStats(
        totalUsers: _i(j['totalUsers']),
        customers: _i(j['customers']),
        lockedUsers: _i(j['lockedUsers']),
        totalVehicles: _i(j['totalVehicles']),
        activeVehicles: _i(j['activeVehicles']),
        totalBookings: _i(j['totalBookings']),
        revenue: _i(j['revenue']),
        commission: _i(j['commission']),
        byStatus: (j['bookingsByStatus'] as Map<String, dynamic>).map((k, v) => MapEntry(k, _i(v))),
        monthly: (j['monthly'] as List).map((e) => MonthStat(e['month'] as String, _i(e['bookings']), _i(e['revenue']))).toList(),
        top: (j['topVehicles'] as List).map((e) => TopVehicle(e['id'] as String, e['name'] as String, _i(e['bookings']))).toList(),
      );
}

class AdminUser {
  final String id, fullName, email, role, status;
  final String? phone;
  const AdminUser({required this.id, required this.fullName, required this.email, required this.role, required this.status, this.phone});

  bool get locked => status != 'ACTIVE';
  bool get isAdmin => role == 'ADMIN';

  factory AdminUser.fromJson(Map<String, dynamic> j) => AdminUser(
        id: j['id'] as String,
        fullName: j['fullName'] as String,
        email: j['email'] as String,
        role: j['role'] as String,
        status: j['status'] as String,
        phone: j['phone'] as String?,
      );
}

class AdminUserPage {
  final List<AdminUser> items;
  final int page, totalPages, totalItems;
  const AdminUserPage(this.items, this.page, this.totalPages, this.totalItems);
}

class AdminService {
  static Dio get _dio => ApiClient.instance.dio;

  static Future<T> _call<T>(Future<T> Function() run) async {
    try {
      return await run();
    } on DioException catch (e) {
      throw Exception(errorMessage(e));
    }
  }

  static Future<AdminStats> stats() => _call(() async {
        final res = await _dio.get('/api/admin/stats');
        return AdminStats.fromJson(res.data['data'] as Map<String, dynamic>);
      });

  static Future<AdminUserPage> users({String q = '', String? role, String? status, int page = 0}) => _call(() async {
        final res = await _dio.get('/api/admin/users', queryParameters: {
          'page': page,
          'size': 15,
          if (q.isNotEmpty) 'q': q,
          if (role != null) 'role': role,
          if (status != null) 'status': status,
        });
        final d = res.data['data'] as Map<String, dynamic>;
        return AdminUserPage(
          (d['items'] as List).map((e) => AdminUser.fromJson(e as Map<String, dynamic>)).toList(),
          (d['page'] as num).toInt(),
          (d['totalPages'] as num).toInt(),
          (d['totalItems'] as num).toInt(),
        );
      });

  static Future<AdminUser> setStatus(String id, bool lock) => _call(() async {
        final res = await _dio.put('/api/admin/users/$id/status', data: {'status': lock ? 'LOCKED' : 'ACTIVE'});
        return AdminUser.fromJson(res.data['data'] as Map<String, dynamic>);
      });
}
