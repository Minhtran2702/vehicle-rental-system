import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/status_badge.dart';
import 'owner_bookings_screen.dart';

/// Tab "Đơn của tôi": 2 tab con. "Tôi đi thuê" = đơn mình đặt; "Khách thuê xe của tôi" = đơn gửi tới xe mình cho thuê.
class BookingsScreen extends StatelessWidget {
  const BookingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Đơn của tôi'),
          actions: [IconButton(icon: const Icon(Icons.notifications_outlined), onPressed: () => context.push('/me/notifications'))],
          bottom: const TabBar(tabs: [Tab(text: 'Tôi đi thuê'), Tab(text: 'Khách thuê xe của tôi')]),
        ),
        body: const TabBarView(children: [_RenterBookings(), OwnerBookingsScreen(embedded: true)]),
      ),
    );
  }
}

class _RenterBookings extends StatefulWidget {
  const _RenterBookings();

  @override
  State<_RenterBookings> createState() => _RenterBookingsState();
}

class _RenterBookingsState extends State<_RenterBookings> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  List<Booking>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await BookingService.mine();
      if (!mounted) return;
      setState(() { _items = items; _error = null; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _error = errorMessage(e); });
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return _body();
  }

  Widget _body() {
    if (_error != null) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(_error!, style: const TextStyle(color: AppColors.danger), textAlign: TextAlign.center),
          TextButton(onPressed: () { setState(() => _error = null); _load(); }, child: const Text('Thử lại')),
        ]),
      );
    }
    if (_items == null) return const Center(child: CircularProgressIndicator());
    if (_items!.isEmpty) return const Center(child: Text('Bạn chưa có đơn đặt xe nào', style: TextStyle(color: AppColors.muted)));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _items!.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, i) {
          final b = _items![i];
          return InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () async {
              await context.push('/me/bookings/${b.id}');
              _load();
            },
            child: Ink(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text(b.vehicleName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                  StatusBadge(status: b.status, label: bookingStatusLabel[b.status]),
                ]),
                const SizedBox(height: 6),
                Text('${fmtTime(b.pickupDatetime)} → ${fmtTime(b.returnDatetime)}', style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                const SizedBox(height: 6),
                Text(vnd(b.totalAmount), style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w700)),
              ]),
            ),
          );
        },
      ),
    );
  }
}
