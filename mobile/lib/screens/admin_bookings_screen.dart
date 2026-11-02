import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../booking/admin_booking_service.dart';
import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/status_badge.dart';

/// Admin: xem mọi đơn đặt xe, lọc theo trạng thái, đổi trạng thái hoặc huỷ + hoàn tiền.
class AdminBookingsScreen extends StatefulWidget {
  const AdminBookingsScreen({super.key});

  @override
  State<AdminBookingsScreen> createState() => _AdminBookingsScreenState();
}

class _AdminBookingsScreenState extends State<AdminBookingsScreen> {
  static const _filters = ['', 'PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED'];
  static const _actions = <String, List<(String, String)>>{
    'PENDING': [('confirm', 'Chấp nhận'), ('reject', 'Từ chối')],
    'CONFIRMED': [('start', 'Giao xe')],
    'IN_PROGRESS': [('complete', 'Hoàn thành')],
  };

  String _status = '';
  List<Booking>? _items;
  String? _error;
  String? _busyId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await AdminBookingService.bookings(_status);
      if (!mounted) return;
      setState(() { _items = items; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(e));
    }
  }

  void _toast(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));

  Future<void> _act(Booking b, String action) async {
    setState(() => _busyId = b.id);
    try {
      await BookingService.ownerAction(b.id, action);
      _toast('Đã cập nhật đơn');
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _cancel(Booking b) async {
    try {
      final p = await BookingService.cancelPreview(b.id);
      if (!mounted) return;
      final ok = await showDialog<bool>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Huỷ đơn và hoàn tiền?'),
          content: Text(p.paid ? 'Đơn đã thanh toán. Số tiền hoàn lại: ${vnd(p.refundAmount)}.' : 'Đơn chưa thanh toán, không phát sinh hoàn tiền.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Không huỷ')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Huỷ đơn', style: TextStyle(color: AppColors.danger))),
          ],
        ),
      );
      if (ok != true) return;
      setState(() => _busyId = b.id);
      await BookingService.cancel(b.id);
      _toast('Đã huỷ đơn');
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Đơn đặt xe')),
      body: Column(children: [
        SizedBox(
          height: 52,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            children: [
              for (final f in _filters)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(f.isEmpty ? 'Tất cả' : bookingStatusLabel[f] ?? f),
                    selected: _status == f,
                    onSelected: (_) { setState(() { _status = f; _items = null; }); _load(); },
                  ),
                ),
            ],
          ),
        ),
        Expanded(child: _body()),
      ]),
    );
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
    if (_items!.isEmpty) return const Center(child: Text('Không có đơn nào', style: TextStyle(color: AppColors.muted)));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _items!.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, i) {
          final b = _items![i];
          final acts = _actions[b.status] ?? const [];
          final canCancel = b.status == 'PENDING' || b.status == 'CONFIRMED';
          return Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(b.vehicleName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                StatusBadge(status: b.status, label: bookingStatusLabel[b.status]),
              ]),
              const SizedBox(height: 4),
              Text('Khách: ${b.customerName ?? ''}', style: const TextStyle(fontSize: 13)),
              Text('${fmtTime(b.pickupDatetime)} → ${fmtTime(b.returnDatetime)}', style: const TextStyle(color: AppColors.muted, fontSize: 13)),
              Text(vnd(b.totalAmount), style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Wrap(spacing: 8, children: [
                TextButton(onPressed: () => context.push('/me/bookings/${b.id}'), child: const Text('Chi tiết')),
                for (final a in acts)
                  OutlinedButton(onPressed: _busyId == b.id ? null : () => _act(b, a.$1), child: Text(a.$2)),
                if (canCancel)
                  OutlinedButton(
                    onPressed: _busyId == b.id ? null : () => _cancel(b),
                    style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                    child: const Text('Huỷ + hoàn tiền'),
                  ),
              ]),
            ]),
          );
        },
      ),
    );
  }
}
