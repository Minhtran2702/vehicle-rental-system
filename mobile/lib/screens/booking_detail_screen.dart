import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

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

  Widget _body() {
    if (_error != null) return Center(child: Text(_error!, style: const TextStyle(color: AppColors.danger)));
    final b = _b;
    if (b == null) return const Center(child: CircularProgressIndicator());
    final canPay = (b.status == 'CONFIRMED' || b.status == 'IN_PROGRESS') && _pays.isEmpty;
    final canCancel = b.status == 'PENDING' || b.status == 'CONFIRMED';
    return RefreshIndicator(onRefresh: _load, child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(16), children: [
      _card([
        Row(children: [
          Expanded(child: Text(b.vehicleName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 18))),
          StatusBadge(status: b.status, label: bookingStatusLabel[b.status]),
        ]),
        const SizedBox(height: 10),
        Text('Nhận xe: ${fmtTime(b.pickupDatetime)}', style: const TextStyle(fontWeight: FontWeight.w600)),
        Text(b.pickupLocation, style: const TextStyle(color: AppColors.muted)),
        const SizedBox(height: 6),
        Text('Trả xe: ${fmtTime(b.returnDatetime)}', style: const TextStyle(fontWeight: FontWeight.w600)),
        Text(b.returnLocation, style: const TextStyle(color: AppColors.muted)),
      ]),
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
