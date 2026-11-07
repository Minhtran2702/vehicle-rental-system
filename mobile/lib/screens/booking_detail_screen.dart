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
      _toast('Thanh toán thành công');
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  static const _ownerActions = <String, List<(String, String, bool)>>{
    'PENDING': [('confirm', 'Chấp nhận đơn', false), ('reject', 'Từ chối', true)],
    'CONFIRMED': [('start', 'Giao xe', false), ('cancel', 'Huỷ đơn', true)],
    'IN_PROGRESS': [('complete', 'Hoàn thành', false)],
  };

  Future<void> _ownerAct(String action, String label, bool danger) async {
    if (danger) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (_) => AlertDialog(
          title: Text('$label?'),
          content: Text(_b?.vehicleName ?? ''),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Không')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: Text(label, style: const TextStyle(color: AppColors.danger))),
          ],
        ),
      );
      if (ok != true) return;
    }
    setState(() => _busy = true);
    try {
      await BookingService.ownerAction(widget.bookingId, action);
      _toast('Đã cập nhật đơn');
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
          title: const Text('Huỷ đơn này?'),
          content: Text(p.paid ? '${p.policy}\nSố tiền được hoàn: ${vnd(p.refundAmount)}' : 'Đơn chưa thanh toán nên không mất phí.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Không')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Huỷ đơn', style: TextStyle(color: AppColors.danger))),
          ],
        ),
      );
      if (ok != true) return;
      setState(() => _busy = true);
      await BookingService.cancel(widget.bookingId);
      _toast('Đã huỷ đơn');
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
          tooltip: 'Quay lại',
          onPressed: () => context.canPop() ? context.pop() : context.go('/bookings'),
        ),
        title: const Text('Chi tiết đơn'),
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
            Text('Mã đơn #${b.id.substring(0, 8).toUpperCase()} · Đặt lúc ${fmtTime(b.createdAt ?? '')}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            const SizedBox(height: 6),
            Text('Thuê ${daysText(b.totalDays)} ngày · ${vnd(b.totalAmount)}', style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.brand)),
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
          Text(place.isEmpty ? 'Chưa có địa điểm' : '📍 $place', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
      ),
    );
  }

  Widget _schedule(Booking b) => _card([
        const Text('Lịch nhận / trả xe', style: TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 10),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _stop('NHẬN XE', const Color(0xFF15803D), const Color(0xFFE8F6EC), b.pickupDatetime, b.pickupLocation),
          const SizedBox(width: 10),
          _stop('TRẢ XE', const Color(0xFFC2410C), const Color(0xFFFFF0E4), b.returnDatetime, b.returnLocation),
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
            Text(n == '?' ? 'Chưa cập nhật' : n, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: AppColors.ink)),
            Text(phone == null || phone.isEmpty ? '📞 Chưa có số điện thoại' : '📞 $phone', style: TextStyle(color: phone == null || phone.isEmpty ? AppColors.muted : AppColors.brand, fontWeight: FontWeight.w600)),
          ]),
        ),
        if (phone != null && phone.isNotEmpty)
          IconButton(
            tooltip: 'Sao chép số điện thoại',
            icon: const Icon(Icons.copy, size: 20, color: AppColors.brand),
            onPressed: () { Clipboard.setData(ClipboardData(text: phone)); _toast('Đã sao chép $phone'); },
          ),
      ]),
    ]);
  }

  Widget _body() {
    if (_error != null) return Center(child: Text(_error!, style: const TextStyle(color: AppColors.danger)));
    final b = _b;
    if (b == null) return const Center(child: CircularProgressIndicator());
    final isCustomer = context.read<AuthProvider>().user?.id == b.customerId;
    final canPay = isCustomer && (b.status == 'CONFIRMED' || b.status == 'IN_PROGRESS') && _pays.isEmpty;
    final canCancel = isCustomer && (b.status == 'PENDING' || b.status == 'CONFIRMED');
    final ownerActs = isCustomer ? const <(String, String, bool)>[] : (_ownerActions[b.status] ?? const []);
    return RefreshIndicator(onRefresh: _load, child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(16), children: [
      _header(b),
      _schedule(b),
      _person('Khách thuê xe', b.customerName, b.customerPhone, Icons.person),
      _person('Chủ xe', b.ownerName, b.ownerPhone, Icons.key),
      _card([
        _row('Giá thuê (${daysText(b.totalDays)} ngày)', vnd(b.subtotal)),
        if (b.discount > 0) _row('Giảm giá${b.couponCode != null ? ' (${b.couponCode})' : ''}', '-${vnd(b.discount)}'),
        _row('Thuế VAT 10%', vnd(b.tax)),
        _row('Tổng cộng', vnd(b.totalAmount), bold: true),
        if (b.securityDeposit != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text('Tiền cọc ${vnd(b.securityDeposit!)} chủ xe thu riêng.', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ),
      ]),
      _card([
        const Text('Thanh toán', style: TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        if (_pays.isEmpty && !canPay)
          Text(b.status == 'PENDING' ? 'Chờ chủ xe chấp nhận đơn rồi mới thanh toán được.' : 'Chưa có thanh toán.', style: const TextStyle(color: AppColors.muted)),
        for (final p in _pays)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${p.methodName ?? ''} · ${vnd(p.amount)}', style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text('Mã GD ${p.transactionRef ?? ''}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                  if (p.refundAmount > 0) Text('Hoàn ${vnd(p.refundAmount)}', style: const TextStyle(color: Color(0xFF6B21A8), fontSize: 12)),
                ]),
              ),
              StatusBadge(status: p.status, label: p.status == 'PAID' ? 'Đã thanh toán' : p.status == 'REFUNDED' ? 'Đã hoàn tiền' : p.status),
            ]),
          ),
        if (canPay) ...[
          DropdownButtonFormField<String>(
            value: _methods.any((m) => m.code == _method) ? _method : null,
            decoration: const InputDecoration(labelText: 'Phương thức'),
            items: [for (final m in _methods) DropdownMenuItem(value: m.code, child: Text(m.name))],
            onChanged: (v) => setState(() => _method = v ?? _method),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: FilledButton(onPressed: _busy ? null : _pay, child: Text('Thanh toán ${vnd(b.totalAmount)}')),
          ),
        ],
      ]),
      if (ownerActs.isNotEmpty)
        _card([
          Text(b.status == 'PENDING' ? 'Khách đang chờ bạn chấp nhận đơn này' : 'Cập nhật trạng thái đơn', style: const TextStyle(fontWeight: FontWeight.w700)),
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
                      : FilledButton(onPressed: _busy ? null : () => _ownerAct(ownerActs[k].$1, ownerActs[k].$2, false), child: Text(ownerActs[k].$2)),
                ),
              ),
            ],
          ]),
        ]),
      if (canCancel)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: OutlinedButton(
            onPressed: _busy ? null : _cancel,
            style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
            child: const Text('Huỷ đơn'),
          ),
        ),
      if (b.history.isNotEmpty)
        _card([
          const Text('Lịch sử trạng thái', style: TextStyle(fontWeight: FontWeight.w700)),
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
