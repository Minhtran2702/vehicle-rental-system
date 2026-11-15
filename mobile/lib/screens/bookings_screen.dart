import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../booking/notification_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/status_badge.dart';
import '../widgets/date_range_filter.dart';
import 'owner_bookings_screen.dart';

/// Tab "Đơn của tôi": 2 tab con "Xe tôi thuê" (đơn mình đặt) và "Xe tôi cho thuê" (đơn gửi tới xe mình).
/// Đơn có thông báo mới được làm nổi bật, tab có đơn mới hiện số đỏ.
class BookingsScreen extends StatefulWidget {
  const BookingsScreen({super.key});

  @override
  State<BookingsScreen> createState() => _BookingsScreenState();
}

class _BookingsScreenState extends State<BookingsScreen> {
  Set<String> _mine = {};
  Set<String> _incoming = {};

  @override
  void initState() {
    super.initState();
    NotificationService.refreshUnread();
    BookingService.mine().then((l) { if (mounted) setState(() => _mine = l.map((b) => b.id).toSet()); }).catchError((_) {});
    BookingService.incoming().then((l) { if (mounted) setState(() => _incoming = l.map((b) => b.id).toSet()); }).catchError((_) {});
  }

  Widget _tab(String label, int n) => Tab(
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Text(label),
          if (n > 0) ...[
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
              decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(999)),
              child: Text('$n', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
            ),
          ],
        ]),
      );

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Set<String>>(
      valueListenable: NotificationService.unreadRefs,
      builder: (_, unread, __) => DefaultTabController(
        length: 2,
        child: Scaffold(
          appBar: AppBar(
            title: const Text('My bookings'),
            bottom: TabBar(tabs: [
              _tab('I rent', unread.where(_mine.contains).length),
              _tab('My customers', unread.where(_incoming.contains).length),
            ]),
          ),
          body: const TabBarView(children: [_RenterBookings(), OwnerBookingsScreen(embedded: true)]),
        ),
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
  BookingFilter _filter = const BookingFilter();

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
          TextButton(onPressed: () { setState(() => _error = null); _load(); }, child: const Text('Try again')),
        ]),
      );
    }
    if (_items == null) return const Center(child: CircularProgressIndicator());
    if (_items!.isEmpty) return const Center(child: Text('You have not rented any cars yet', style: TextStyle(color: AppColors.muted)));
    final shown = _filter.apply<Booking>(_items!, (b) => b.pickupDatetime, (b) => b.returnDatetime);
    return Column(children: [
      BookingFilterBar(filter: _filter, onChanged: (f) => setState(() => _filter = f)),
      Expanded(child: shown.isEmpty
        ? Center(child: Text(_filter.emptyText, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)))
        : ClipRect(child: ValueListenableBuilder<Set<String>>(
      valueListenable: NotificationService.unreadRefs,
      builder: (_, __, ___) => RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: shown.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, i) {
          final b = shown[i];
          final isNew = NotificationService.unreadRefs.value.contains(b.id);
          return InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () async {
              await context.push('/me/bookings/${b.id}');
              _load();
            },
            child: Ink(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: isNew ? AppColors.brassSoft : Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: isNew ? AppColors.brass : AppColors.line, width: isNew ? 1.5 : 1),
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text(b.vehicleName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                  if (isNew)
                    Container(
                      margin: const EdgeInsets.only(right: 6),
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(999)),
                      child: const Text('New', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                    ),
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
    )))),
    ]);
  }
}
