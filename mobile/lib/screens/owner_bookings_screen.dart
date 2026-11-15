import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/config.dart';

import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../booking/notification_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/status_badge.dart';
import '../widgets/date_range_filter.dart';

/// Đơn nhận: các đơn khách đã thanh toán cho xe của mình. Chủ xe chỉ giao xe.
class OwnerBookingsScreen extends StatefulWidget {
  /// true = nhúng làm 1 tab (không có thanh tiêu đề riêng)
  final bool embedded;
  const OwnerBookingsScreen({super.key, this.embedded = false});

  @override
  State<OwnerBookingsScreen> createState() => _OwnerBookingsScreenState();
}

class _OwnerBookingsScreenState extends State<OwnerBookingsScreen> {
  List<Booking>? _items;
  String? _error;
  BookingFilter _filter = const BookingFilter();
  String? _busyId;

  /// Nút hiện theo trạng thái đơn: (action, nhãn, nguy hiểm?)
  static const _actions = <String, List<(String, String, bool)>>{
    // Đơn tự xác nhận khi khách thanh toán xong: chủ xe chỉ giao xe (hoặc huỷ). Đang thuê thì tự hoàn thành khi tới giờ trả, không có nút.
    'CONFIRMED': [('start', 'Hand over the car', false)],
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await BookingService.incoming();
      if (!mounted) return;
      setState(() { _items = items; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(e));
    }
  }

  Future<void> _run(Booking b, String action, String label, bool danger) async {
    if (danger) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (_) => AlertDialog(
          title: Text('${label} this booking?'),
          content: Text(b.vehicleName),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('No')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: Text(label, style: const TextStyle(color: AppColors.danger))),
          ],
        ),
      );
      if (ok != true) return;
    }
    setState(() => _busyId = b.id);
    try {
      await BookingService.ownerAction(b.id, action);
      await _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.embedded) return _body();
    return Scaffold(appBar: AppBar(title: const Text('Incoming bookings')), body: _body());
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
    if (_items!.isEmpty) return const Center(child: Text('No customers have booked your cars yet', style: TextStyle(color: AppColors.muted)));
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
          final acts = _actions[b.status] ?? const <(String, String, bool)>[];
          final notYet = DateTime.parse(b.pickupDatetime).isAfter(DateTime.now()); // chưa tới giờ nhận xe thì nút giao xe bị xám
          final isNew = NotificationService.unreadRefs.value.contains(b.id);
          final img = b.imageUrl;
          final phone = b.customerPhone;
          return InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () async {
              await context.push('/me/bookings/${b.id}');
              _load();
            },
            child: Ink(
              decoration: BoxDecoration(
                color: isNew ? AppColors.brassSoft : Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: isNew ? AppColors.brass : AppColors.line, width: isNew ? 1.5 : 1),
              ),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: SizedBox(
                        width: 84,
                        height: 64,
                        child: img == null || img.isEmpty
                            ? Container(color: AppColors.brandSoft, child: const Icon(Icons.directions_car, color: AppColors.brand))
                            : Image.network(AppConfig.fullUrl(img), fit: BoxFit.cover,
                                errorBuilder: (_, __, ___) => Container(color: AppColors.brandSoft, child: const Icon(Icons.directions_car, color: AppColors.brand))),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: Text(b.vehicleName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: AppColors.ink))),
                          if (isNew) const Padding(padding: EdgeInsets.only(left: 6), child: _NewChip()),
                        ]),
                        const SizedBox(height: 4),
                        StatusBadge(status: b.status, label: bookingStatusLabel[b.status]),
                      ]),
                    ),
                  ]),
                  const SizedBox(height: 10),
                  Row(children: [
                    const Icon(Icons.person_outline, size: 18, color: AppColors.muted),
                    const SizedBox(width: 6),
                    Expanded(child: Text(b.customerName ?? 'Customer', style: const TextStyle(fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis)),
                    if (phone != null && phone.isNotEmpty) ...[
                      const Icon(Icons.phone_outlined, size: 16, color: AppColors.brand),
                      const SizedBox(width: 4),
                      Text(phone, style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w600, fontSize: 13)),
                    ],
                  ]),
                  const SizedBox(height: 6),
                  Row(children: [
                    const Icon(Icons.schedule, size: 18, color: AppColors.muted),
                    const SizedBox(width: 6),
                    Expanded(child: Text('${fmtTime(b.pickupDatetime)} → ${fmtTime(b.returnDatetime)}', style: const TextStyle(color: AppColors.muted, fontSize: 13))),
                  ]),
                  const SizedBox(height: 8),
                  Row(children: [
                    Text(vnd(b.totalAmount), style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w800, fontSize: 16)),
                    const Spacer(),
                    const Text('View details', style: TextStyle(color: AppColors.muted, fontSize: 12)),
                    const Icon(Icons.chevron_right, size: 18, color: AppColors.muted),
                  ]),
                  if (acts.isNotEmpty) ...[
                    const Divider(height: 20),
                    Row(children: [
                      for (var k = 0; k < acts.length; k++) ...[
                        if (k > 0) const SizedBox(width: 8),
                        Expanded(
                          child: acts[k].$3
                              ? OutlinedButton(
                                  onPressed: _busyId == b.id ? null : () => _run(b, acts[k].$1, acts[k].$2, true),
                                  style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                                  child: Text(acts[k].$2),
                                )
                              : FilledButton(onPressed: (_busyId == b.id || (acts[k].$1 == 'start' && notYet)) ? null : () => _run(b, acts[k].$1, acts[k].$2, false), child: Text(acts[k].$2)),
                        ),
                      ],
                    ]),
                  ],
                ]),
              ),
            ),
          );
        },
      ),
    )))),
    ]);
  }
}

class _NewChip extends StatelessWidget {
  const _NewChip();
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(999)),
        child: const Text('New', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
      );
}
