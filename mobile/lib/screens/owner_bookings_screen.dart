import 'package:flutter/material.dart';

import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../booking/notification_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/status_badge.dart';

/// Đơn nhận: các đơn khách đặt xe của mình. Chủ xe chấp nhận / từ chối / giao xe / hoàn thành.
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
  String? _busyId;

  /// Nút hiện theo trạng thái đơn: (action, nhãn, nguy hiểm?)
  static const _actions = <String, List<(String, String, bool)>>{
    'PENDING': [('confirm', 'Chấp nhận', false), ('reject', 'Từ chối', true)],
    'CONFIRMED': [('start', 'Giao xe', false), ('cancel', 'Huỷ đơn', true)],
    'IN_PROGRESS': [('complete', 'Hoàn thành', false)],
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
          title: Text('$label đơn này?'),
          content: Text(b.vehicleName),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Không')),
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
    return Scaffold(appBar: AppBar(title: const Text('Đơn nhận')), body: _body());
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
    if (_items!.isEmpty) return const Center(child: Text('Chưa có khách nào đặt xe của bạn', style: TextStyle(color: AppColors.muted)));
    return ValueListenableBuilder<Set<String>>(
      valueListenable: NotificationService.unreadRefs,
      builder: (_, __, ___) => RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _items!.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, i) {
          final b = _items![i];
          final acts = _actions[b.status] ?? const [];
          final isNew = NotificationService.unreadRefs.value.contains(b.id);
          return Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: isNew ? AppColors.brassSoft : Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: isNew ? AppColors.brass : AppColors.line, width: isNew ? 1.5 : 1),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(b.vehicleName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                if (isNew) const Padding(padding: EdgeInsets.only(right: 6), child: _NewChip()),
                StatusBadge(status: b.status, label: bookingStatusLabel[b.status]),
              ]),
              const SizedBox(height: 6),
              Text('Khách: ${b.customerName ?? ''}', style: const TextStyle(fontSize: 13)),
              Text('${fmtTime(b.pickupDatetime)} → ${fmtTime(b.returnDatetime)}', style: const TextStyle(color: AppColors.muted, fontSize: 13)),
              Text(vnd(b.totalAmount), style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w700)),
              if (acts.isNotEmpty) ...[
                const SizedBox(height: 10),
                Wrap(spacing: 8, children: [
                  for (final a in acts)
                    a.$3
                        ? OutlinedButton(
                            onPressed: _busyId == b.id ? null : () => _run(b, a.$1, a.$2, true),
                            style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                            child: Text(a.$2),
                          )
                        : FilledButton(onPressed: _busyId == b.id ? null : () => _run(b, a.$1, a.$2, false), child: Text(a.$2)),
                ]),
              ],
            ]),
          );
        },
      ),
    ));
  }
}

class _NewChip extends StatelessWidget {
  const _NewChip();
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(999)),
        child: const Text('Mới', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
      );
}
