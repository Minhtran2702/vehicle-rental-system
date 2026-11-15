import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../booking/booking_models.dart';
import '../booking/booking_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';

/// Đặt xe: chọn giờ nhận/trả -> kiểm tra xe trống + báo giá (có mã giảm giá) -> bấm đặt.
/// Mở bằng: context.push('/me/book/<vehicleId>')
class BookingNewScreen extends StatefulWidget {
  final String vehicleId;
  const BookingNewScreen({super.key, required this.vehicleId});

  @override
  State<BookingNewScreen> createState() => _BookingNewScreenState();
}

class _BookingNewScreenState extends State<BookingNewScreen> {
  DateTime? _from, _to;
  final _coupon = TextEditingController();
  final _pickup = TextEditingController();
  final _return = TextEditingController();
  Availability? _avail;
  List<BusyPeriod> _blocks = []; // lịch bận của xe, dùng để khoá ngày kín lịch trong hộp chọn ngày
  Quote? _quote;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _loadBusy();
  }

  Future<void> _loadBusy() async {
    try {
      final a = await BookingService.busyOf(widget.vehicleId);
      if (mounted) setState(() => _blocks = a.busy);
    } catch (_) {
      // không tải được lịch thì vẫn đặt được, Back-end sẽ kiểm tra lại khi gửi
    }
  }

  bool _fullBusy(DateTime d) => _blocks.any((b) => b.coversDay(d));

  @override
  void dispose() {
    _coupon.dispose();
    _pickup.dispose();
    _return.dispose();
    super.dispose();
  }

  /// "2026-12-01T09:00:00" - đúng định dạng Back-end cần.
  String _iso(DateTime d) {
    String two(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)}T${two(d.hour)}:${two(d.minute)}:00';
  }

  String _show(DateTime? d) {
    if (d == null) return 'Select time';
    String two(int n) => n.toString().padLeft(2, '0');
    return '${two(d.day)}/${two(d.month)}/${d.year} ${two(d.hour)}:${two(d.minute)}';
  }

  Future<void> _pick(bool isFrom) async {
    final now = DateTime.now();
    var init = (isFrom ? _from : _to) ?? now.add(Duration(days: isFrom ? 1 : 2));
    // ngày mở sẵn trong hộp chọn phải là ngày còn chọn được, nên lùi tới ngày trống gần nhất
    for (var i = 0; i < 365 && _fullBusy(init); i++) {
      init = init.add(const Duration(days: 1));
    }
    final date = await showDatePicker(
      context: context,
      initialDate: init,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
      selectableDayPredicate: (d) => !_fullBusy(d),
      helpText: 'Gray days are fully booked',
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(init));
    if (time == null) return;
    final d = DateTime(date.year, date.month, date.day, time.hour, time.minute);
    if (!d.isAfter(DateTime.now())) {
      if (mounted) setState(() => _error = 'Please pick a time in the future');
      return;
    }
    setState(() {
      _error = null;
      if (isFrom) { _from = d; } else { _to = d; }
      _avail = null;
      _quote = null;
    });
    if (_from != null && _to != null) _check();
  }

  /// Kiểm tra xe trống rồi lấy báo giá.
  Future<void> _check() async {
    if (_from == null || _to == null) return;
    if (!_to!.isAfter(_from!)) {
      setState(() { _error = 'Return time must be after pickup time'; _avail = null; _quote = null; });
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      final a = await BookingService.availability(widget.vehicleId, _iso(_from!), _iso(_to!));
      Quote? q;
      if (a.available) {
        final c = _coupon.text.trim();
        q = await BookingService.quote(widget.vehicleId, _iso(_from!), _iso(_to!), c.isEmpty ? null : c);
      }
      if (!mounted) return;
      setState(() { _avail = a; _quote = q; });
    } catch (e) {
      if (mounted) setState(() { _error = errorMessage(e); _quote = null; });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _book() async {
    setState(() { _busy = true; _error = null; });
    try {
      final c = _coupon.text.trim();
      final id = await BookingService.create(
        widget.vehicleId, _iso(_from!), _iso(_to!),
        _pickup.text.trim(), _return.text.trim(), c.isEmpty ? null : c,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Booking created, please complete the payment')));
      context.go('/me/bookings/$id');
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _timeBox(String label, DateTime? d, bool isFrom) => Expanded(
        child: OutlinedButton(
          onPressed: _busy ? null : () => _pick(isFrom),
          style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 14)),
          child: Column(children: [
            Text(label, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            Text(_show(d), style: const TextStyle(fontWeight: FontWeight.w600)),
          ]),
        ),
      );

  Widget _row(String l, String v, {bool bold = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(l, style: const TextStyle(color: AppColors.muted)),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w500, color: bold ? AppColors.brand : null)),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    final q = _quote;
    final ready = q != null && _avail?.available == true && _pickup.text.trim().isNotEmpty && _return.text.trim().isNotEmpty;
    return Scaffold(
      appBar: AppBar(title: const Text('Book now')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Row(children: [_timeBox('Pickup', _from, true), const SizedBox(width: 10), _timeBox('Return', _to, false)]),
        const SizedBox(height: 14),
        TextField(controller: _pickup, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'Pickup location')),
        const SizedBox(height: 12),
        TextField(controller: _return, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'Return location')),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(child: TextField(controller: _coupon, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Coupon code (optional)'))),
          const SizedBox(width: 10),
          OutlinedButton(
            style: OutlinedButton.styleFrom(minimumSize: const Size(0, 52)), // theme đặt minimumSize rộng vô hạn, trong Row sẽ lỗi
            onPressed: _busy || _from == null || _to == null ? null : _check,
            child: const Text('Apply'),
          ),
        ]),
        const SizedBox(height: 16),
        if (_busy) const Center(child: Padding(padding: EdgeInsets.all(8), child: CircularProgressIndicator())),
        if (_error != null) Text(_error!, style: const TextStyle(color: AppColors.danger)),
        if (_blocks.isNotEmpty) ...[
          const Text('Booked dates:', style: TextStyle(fontWeight: FontWeight.w600)),
          for (final b in _blocks.take(5)) Text('${_show(b.from)} → ${_show(b.to)}', style: const TextStyle(color: AppColors.muted, fontSize: 13)),
          const SizedBox(height: 12),
        ],
        if (_avail != null && !_avail!.available)
          Text(_avail!.reason ?? 'The vehicle is not available during this period', style: const TextStyle(color: AppColors.danger)),
        if (q != null && q.couponNote != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text('Coupon not valid: ${q.couponNote}. No discount applied, you can still book at the full price.',
                style: const TextStyle(color: Color(0xFFB45309), fontSize: 13)),
          ),
        if (q != null)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(q.vehicleName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              const SizedBox(height: 8),
              _row('${vnd(q.pricePerDay)} × ${daysText(q.totalDays)} days', vnd(q.subtotal)),
              if (q.discount > 0) _row('Discount${q.couponCode != null ? ' (${q.couponCode})' : ''}', '-${vnd(q.discount)}'),
              _row('VAT 10%', vnd(q.tax)),
              _row('Total', vnd(q.totalAmount), bold: true),
            ]),
          ),
        const SizedBox(height: 16),
        FilledButton(onPressed: ready && !_busy ? _book : null, child: const Text('Continue to payment')),
        if (q != null && !ready)
          const Padding(padding: EdgeInsets.only(top: 8), child: Text('Enter pickup and return locations to book.', style: TextStyle(color: AppColors.muted, fontSize: 12))),
      ]),
    );
  }
}
