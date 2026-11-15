import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import '../core/config.dart';

import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../booking/notification_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/status_badge.dart';

/// Chi tiết đơn: thông tin, giá, thanh toán (demo), huỷ đơn + xem tiền hoàn, lịch sử trạng thái.
class BookingDetailScreen extends StatefulWidget {
  final String bookingId;
  const BookingDetailScreen({super.key, required this.bookingId});

  @override
  State<BookingDetailScreen> createState() => _BookingDetailScreenState();
}

class _BookingDetailScreenState extends State<BookingDetailScreen> {
  Booking? _b;
  List<Payment> _pays = [];
  List<PayMethod> _methods = [];
  String _method = 'CASH';
  String? _error;
  bool _busy = false;
  Timer? _poll; // tự tải lại định kỳ để thấy ngay khi chủ xe duyệt / hoàn thành đơn

  @override
  void initState() {
    super.initState();
    NotificationService.markBookingRead(widget.bookingId);
    _load();
    _poll = Timer.periodic(const Duration(seconds: 5), (_) => _load(silent: true));
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    try {
      final b = await BookingService.get(widget.bookingId);
      final pays = await BookingService.payments(widget.bookingId);
      final methods = _methods.isEmpty ? await BookingService.payMethods() : _methods;
      if (!mounted) return;
      setState(() {
        _b = b; _pays = pays; _methods = methods; _error = null;
        if (methods.isNotEmpty && !methods.any((m) => m.code == _method)) _method = methods.first.code;
      });
    } catch (e) {
      // tải ngầm bị lỗi thì giữ nguyên màn hình đang có
      if (mounted && (!silent || _b == null)) setState(() => _error = errorMessage(e));
    }
  }

  void _toast(String msg) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

  Future<void> _pay() async {
    setState(() => _busy = true);
    try {
      await BookingService.pay(widget.bookingId, _method);
      _toast('Payment successful');
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  static const _ownerActions = <String, List<(String, String, bool)>>{
    // Chủ xe chỉ giao xe (hoặc huỷ). Đang thuê thì không có nút, đơn tự hoàn thành khi tới giờ trả.
    'CONFIRMED': [('start', 'Hand over the car', false)],
  };

  Future<void> _ownerAct(String action, String label, bool danger) async {
    if (danger) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (_) => AlertDialog(
          title: Text('$label?'),
          content: Text(_b?.vehicleName ?? ''),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('No')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: Text(label, style: const TextStyle(color: AppColors.danger))),
          ],
        ),
      );
      if (ok != true) return;
    }
    setState(() => _busy = true);
    try {
      await BookingService.ownerAction(widget.bookingId, action);
      _toast('Booking updated');
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _cancel() async {
    try {
      final p = await BookingService.cancelPreview(widget.bookingId);
      if (!mounted) return;
      final ok = await showDialog<bool>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Cancel this booking?'),
          content: Text(p.paid ? '${p.policy}\nRefund amount: ${vnd(p.refundAmount)}' : 'The booking is unpaid, so there is no charge.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('No')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Cancel booking', style: TextStyle(color: AppColors.danger))),
          ],
        ),
      );
      if (ok != true) return;
      setState(() => _busy = true);
      await BookingService.cancel(widget.bookingId);
      _toast('Booking cancelled');
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        // Nút quay lại: có màn trước thì lùi, không thì về danh sách đơn (vd. vừa đặt xe xong)
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          tooltip: 'Go back',
          onPressed: () => context.canPop() ? context.pop() : context.go('/bookings'),
        ),
        title: const Text('Booking details'),
      ),
      body: _body(),
    );
  }

  Widget _row(String l, String v, {bool bold = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(l, style: const TextStyle(color: AppColors.muted)),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w500, color: bold ? AppColors.brand : null)),
        ]),
      );

  Widget _card(List<Widget> children) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
      );

  Widget _header(Booking b) {
    final img = b.imageUrl;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (img != null && img.isNotEmpty)
          AspectRatio(
            aspectRatio: 16 / 8,
            child: Image.network(AppConfig.fullUrl(img), fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => Container(color: AppColors.brandSoft, child: const Icon(Icons.directions_car, size: 48, color: AppColors.brand))),
          ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(b.vehicleName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 20, color: AppColors.ink))),
              StatusBadge(status: b.status, label: bookingStatusLabel[b.status]),
            ]),
            const SizedBox(height: 6),
            Text('Booking #${b.id.substring(0, 8).toUpperCase()} · Placed at ${fmtTime(b.createdAt ?? '')}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            const SizedBox(height: 6),
            Text('Rent ${daysText(b.totalDays)} days · ${vnd(b.totalAmount)}', style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.brand)),
          ]),
        ),
      ]),
    );
  }

  Widget _stop(String tag, Color color, Color soft, String iso, String place) {
    final time = iso.length >= 16 ? iso.substring(11, 16) : iso;
    final date = iso.length >= 10 ? '${iso.substring(8, 10)}/${iso.substring(5, 7)}/${iso.substring(0, 4)}' : '';
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(12)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('● $tag', style: TextStyle(color: color, fontWeight: FontWeight.w800, fontSize: 12)),
          const SizedBox(height: 6),
          Text(time, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 24, color: AppColors.ink)),
          Text(date, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 6),
          Text(place.isEmpty ? 'No location yet' : '📍 $place', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
      ),
    );
  }

  Widget _schedule(Booking b) => _card([
        const Text('Pickup / return schedule', style: TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 10),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _stop('PICKUP', const Color(0xFF15803D), const Color(0xFFE8F6EC), b.pickupDatetime, b.pickupLocation),
          const SizedBox(width: 10),
          _stop('RETURN', const Color(0xFFC2410C), const Color(0xFFFFF0E4), b.returnDatetime, b.returnLocation),
        ]),
      ]);

  Widget _person(String title, String? name, String? phone, IconData icon) {
    final n = (name == null || name.trim().isEmpty) ? '?' : name.trim();
    return _card([
      Row(children: [
        CircleAvatar(radius: 24, backgroundColor: AppColors.brand, child: Text(n[0].toUpperCase(), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18))),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title.toUpperCase(), style: const TextStyle(color: AppColors.muted, fontSize: 11, fontWeight: FontWeight.w700)),
            Text(n == '?' ? 'Not updated' : n, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: AppColors.ink)),
            Text(phone == null || phone.isEmpty ? '📞 No phone number' : '📞 $phone', style: TextStyle(color: phone == null || phone.isEmpty ? AppColors.muted : AppColors.brand, fontWeight: FontWeight.w600)),
          ]),
        ),
        if (phone != null && phone.isNotEmpty)
          IconButton(
            tooltip: 'Copy phone number',
            icon: const Icon(Icons.copy, size: 20, color: AppColors.brand),
            onPressed: () { Clipboard.setData(ClipboardData(text: phone)); _toast('Copied ${phone}'); },
          ),
      ]),
    ]);
  }

  Widget _body() {
    if (_error != null) return Center(child: Text(_error!, style: const TextStyle(color: AppColors.danger)));
    final b = _b;
    if (b == null) return const Center(child: CircularProgressIndicator());
    final isCustomer = context.read<AuthProvider>().user?.id == b.customerId;
    final canPay = isCustomer && (b.status == 'AWAITING_PAYMENT' || b.status == 'CONFIRMED' || b.status == 'IN_PROGRESS') && _pays.isEmpty;
    final canCancel = isCustomer && (b.status == 'AWAITING_PAYMENT' || b.status == 'PENDING' || b.status == 'CONFIRMED');
    final awaitingPay = canPay && b.status == 'AWAITING_PAYMENT'; // vừa đặt xong: phần thanh toán lên đầu
    final ownerActs = isCustomer ? const <(String, String, bool)>[] : (_ownerActions[b.status] ?? const []);
    final notYet = DateTime.parse(b.pickupDatetime).isAfter(DateTime.now()); // chưa tới giờ nhận xe thì nút giao xe bị xám
    final payCard = _card([
        const Text('Payment', style: TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        if (b.status == 'AWAITING_PAYMENT' && canPay)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: Text('Choose a payment method and pay to confirm your booking. Unpaid bookings are cancelled automatically after 15 minutes.',
                style: TextStyle(color: Color(0xFFB45309), fontSize: 13)),
          ),
        if (_pays.isEmpty && !canPay)
          const Text('No payment yet.', style: TextStyle(color: AppColors.muted)),
        for (final p in _pays)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${p.methodName ?? ''} · ${vnd(p.amount)}', style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text('Transaction ${p.transactionRef ?? ''}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                  if (p.refundAmount > 0) Text('Refund ${vnd(p.refundAmount)}', style: const TextStyle(color: Color(0xFF6B21A8), fontSize: 12)),
                ]),
              ),
              StatusBadge(status: p.status, label: p.status == 'PAID' ? 'Paid' : p.status == 'REFUNDED' ? 'Refunded' : p.status),
            ]),
          ),
        if (canPay) ...[
          DropdownButtonFormField<String>(
            value: _methods.any((m) => m.code == _method) ? _method : null,
            decoration: const InputDecoration(labelText: 'Method'),
            items: [for (final m in _methods) DropdownMenuItem(value: m.code, child: Text(m.name))],
            onChanged: (v) => setState(() => _method = v ?? _method),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: FilledButton(onPressed: _busy ? null : _pay, child: Text('Pay ${vnd(b.totalAmount)}')),
          ),
        ],
    ]);
    return RefreshIndicator(onRefresh: _load, child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(16), children: [
      _header(b),
      if (awaitingPay) payCard,
      _schedule(b),
      _person('Customer', b.customerName, b.customerPhone, Icons.person),
      _person('Owner', b.ownerName, b.ownerPhone, Icons.key),
      _card([
        _row('Rental price (${daysText(b.totalDays)} days)', vnd(b.subtotal)),
        if (b.discount > 0) _row('Discount${b.couponCode != null ? ' (${b.couponCode})' : ''}', '-${vnd(b.discount)}'),
        _row('VAT 10%', vnd(b.tax)),
        _row('Total', vnd(b.totalAmount), bold: true),
      ]),
      if (!awaitingPay) payCard,
      if (ownerActs.isNotEmpty)
        _card([
          const Text('The customer has paid. Hand over the vehicle at pickup time to start the trip.', style: TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          Row(children: [
            for (var k = 0; k < ownerActs.length; k++) ...[
              if (k > 0) const SizedBox(width: 10),
              Expanded(
                child: SizedBox(
                  height: 48,
                  child: ownerActs[k].$3
                      ? OutlinedButton(
                          onPressed: _busy ? null : () => _ownerAct(ownerActs[k].$1, ownerActs[k].$2, true),
                          style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                          child: Text(ownerActs[k].$2),
                        )
                      : FilledButton(onPressed: (_busy || (ownerActs[k].$1 == 'start' && notYet)) ? null : () => _ownerAct(ownerActs[k].$1, ownerActs[k].$2, false), child: Text(ownerActs[k].$2)),
                ),
              ),
            ],
          ]),
        ]),
      if (b.status == 'IN_PROGRESS')
        _card([
          Text(
            '${isCustomer ? 'Your trip is in progress.' : 'The vehicle is rented out.'} The booking completes automatically when the return time is reached (${fmtTime(b.returnDatetime)}).',
            style: const TextStyle(color: AppColors.muted),
          ),
        ]),
      if (canCancel)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: OutlinedButton(
            onPressed: _busy ? null : _cancel,
            style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
            child: const Text('Cancel booking'),
          ),
        ),
      if (b.history.isNotEmpty)
        _card([
          const Text('Status history', style: TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          for (final h in b.history)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Text('${bookingStatusLabel[h.status] ?? h.status} · ${fmtTime(h.at)}${h.note != null ? '\n${h.note}' : ''}', style: const TextStyle(fontSize: 13)),
            ),
        ]),
    ]));
  }
}
