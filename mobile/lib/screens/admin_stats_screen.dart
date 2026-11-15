import 'package:flutter/material.dart';

import '../admin/admin_service.dart';
import '../booking/booking_models.dart';
import '../core/models.dart';
import '../core/theme.dart';

/// Admin: thống kê tổng quan (số người dùng, xe, đơn, doanh thu, 6 tháng gần nhất, xe được đặt nhiều).
class AdminStatsScreen extends StatefulWidget {
  const AdminStatsScreen({super.key});

  @override
  State<AdminStatsScreen> createState() => _AdminStatsScreenState();
}

class _AdminStatsScreenState extends State<AdminStatsScreen> {
  AdminStats? _s;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final s = await AdminService.stats();
      if (mounted) setState(() { _s = s; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Widget _card(String title, String value, String sub) => Expanded(
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            const SizedBox(height: 4),
            Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.ink)),
            const SizedBox(height: 2),
            Text(sub, style: const TextStyle(color: AppColors.muted, fontSize: 11)),
          ]),
        ),
      );

  Widget _box(String title, Widget child) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(top: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
          const SizedBox(height: 12),
          child,
        ]),
      );

  Widget _monthly(AdminStats s) {
    final maxRev = s.monthly.fold<int>(1, (m, e) => e.revenue > m ? e.revenue : m);
    final maxBk = s.monthly.fold<int>(1, (m, e) => e.bookings > m ? e.bookings : m);
    return Column(children: [
      SizedBox(
        height: 130,
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          for (final m in s.monthly)
            Expanded(
              child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.end, mainAxisAlignment: MainAxisAlignment.center, children: [
                  Container(width: 10, height: 100 * m.revenue / maxRev + (m.revenue > 0 ? 3 : 0), color: AppColors.brass),
                  const SizedBox(width: 2),
                  Container(width: 10, height: 100 * m.bookings / maxBk + (m.bookings > 0 ? 3 : 0), color: AppColors.brand),
                ]),
                const SizedBox(height: 4),
                Text('${m.month.substring(5)}/${m.month.substring(2, 4)}', style: const TextStyle(fontSize: 10, color: AppColors.muted)),
              ]),
            ),
        ]),
      ),
      const SizedBox(height: 8),
      const Row(children: [
        Icon(Icons.square, size: 10, color: AppColors.brass), SizedBox(width: 4), Text('Doanh thu', style: TextStyle(fontSize: 11)),
        SizedBox(width: 12),
        Icon(Icons.square, size: 10, color: AppColors.brand), SizedBox(width: 4), Text('Bookings', style: TextStyle(fontSize: 11)),
      ]),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final s = _s;
    return Scaffold(
      appBar: AppBar(title: const Text('Statistics')),
      body: _error != null && s == null
          ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
              Text(_error!, style: const TextStyle(color: AppColors.danger)),
              const SizedBox(height: 12),
              OutlinedButton(onPressed: _load, child: const Text('Try again')),
            ]))
          : s == null
              ? const Center(child: CircularProgressIndicator())
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(16), children: [
                    Row(children: [
                      _card('Users', '${s.totalUsers}', '${s.customers} customers · ${s.lockedUsers} locked'),
                      const SizedBox(width: 12),
                      _card('Vehicles', '${s.totalVehicles}', '${s.activeVehicles} being rented'),
                    ]),
                    const SizedBox(height: 12),
                    Row(children: [
                      _card('Bookings', '${s.totalBookings}', '${s.byStatus['AWAITING_PAYMENT'] ?? 0} awaiting payment'),
                      const SizedBox(width: 12),
                      _card('Doanh thu', vnd(s.revenue), '10% commission: ${vnd(s.commission)}'),
                    ]),
                    _box('Bookings by status', Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final e in s.byStatus.entries)
                        Chip(label: Text('${bookingStatusLabel[e.key] ?? e.key}: ${e.value}'), backgroundColor: AppColors.brandSoft, side: BorderSide.none),
                    ])),
                    _box('Last 6 months', _monthly(s)),
                    _box('Most booked vehicles', s.top.isEmpty
                        ? const Text('No bookings yet.', style: TextStyle(color: AppColors.muted))
                        : Column(children: [
                            for (final v in s.top)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 10),
                                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                  Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                                    Flexible(child: Text(v.name, style: const TextStyle(fontWeight: FontWeight.w600))),
                                    Text('${v.bookings} bookings', style: const TextStyle(color: AppColors.muted)),
                                  ]),
                                  const SizedBox(height: 4),
                                  LinearProgressIndicator(value: v.bookings / s.top.first.bookings, minHeight: 6, color: AppColors.brand, backgroundColor: AppColors.brandSoft),
                                ]),
                              ),
                          ])),
                  ]),
                ),
    );
  }
}
