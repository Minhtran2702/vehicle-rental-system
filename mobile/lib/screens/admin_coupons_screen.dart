import 'package:flutter/material.dart';

import '../booking/admin_booking_service.dart';
import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';

/// Admin: danh sách mã giảm giá, bật / tắt, thêm và sửa.
class AdminCouponsScreen extends StatefulWidget {
  const AdminCouponsScreen({super.key});

  @override
  State<AdminCouponsScreen> createState() => _AdminCouponsScreenState();
}

class _AdminCouponsScreenState extends State<AdminCouponsScreen> {
  List<AdminCoupon>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await AdminBookingService.coupons();
      if (!mounted) return;
      setState(() { _items = items; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(e));
    }
  }

  void _toast(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));

  Future<void> _toggle(AdminCoupon c, bool v) async {
    try {
      await AdminBookingService.setCouponActive(c.id, v);
      await _load();
    } catch (e) {
      _toast(errorMessage(e));
    }
  }

  Future<void> _edit([AdminCoupon? c]) async {
    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _CouponForm(coupon: c),
    );
    if (saved == true) {
      _toast(c == null ? 'Coupon created' : 'Coupon updated');
      _load();
    }
  }

  String _short(String iso) => iso.length >= 10 ? '${iso.substring(8, 10)}/${iso.substring(5, 7)}/${iso.substring(0, 4)}' : iso;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Coupons')),
      floatingActionButton: FloatingActionButton.extended(onPressed: () => _edit(), icon: const Icon(Icons.add), label: const Text('Add coupon')),
      body: _body(),
    );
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
    if (_items!.isEmpty) return const Center(child: Text('No coupons yet', style: TextStyle(color: AppColors.muted)));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
        itemCount: _items!.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, i) {
          final c = _items![i];
          final value = c.discountType == 'PERCENT' ? '${c.discountValue}%' : vnd(c.discountValue);
          return InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => _edit(c),
            child: Ink(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
              child: Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(c.code, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    Text('Discount $value${c.maxDiscount != null ? ' (up to ${vnd(c.maxDiscount!)})' : ''}', style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w600)),
                    Text('Orders from ${vnd(c.minOrderAmount)} · used ${c.usedCount}/${c.usageLimit}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    Text('${_short(c.validFrom)} → ${_short(c.validTo)}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                  ]),
                ),
                Switch(value: c.active, onChanged: (v) => _toggle(c, v)),
              ]),
            ),
          );
        },
      ),
    );
  }
}

class _CouponForm extends StatefulWidget {
  final AdminCoupon? coupon;
  const _CouponForm({this.coupon});

  @override
  State<_CouponForm> createState() => _CouponFormState();
}

class _CouponFormState extends State<_CouponForm> {
  late final TextEditingController _code, _desc, _value, _max, _min, _limit;
  late String _type;
  late DateTime _from, _to;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final c = widget.coupon;
    _code = TextEditingController(text: c?.code ?? '');
    _desc = TextEditingController(text: c?.description ?? '');
    _value = TextEditingController(text: c == null ? '' : '${c.discountValue}');
    _max = TextEditingController(text: c?.maxDiscount == null ? '' : '${c!.maxDiscount}');
    _min = TextEditingController(text: c == null ? '0' : '${c.minOrderAmount}');
    _limit = TextEditingController(text: c == null ? '100' : '${c.usageLimit}');
    _type = c?.discountType ?? 'PERCENT';
    _from = c == null ? DateTime.now() : DateTime.parse(c.validFrom);
    _to = c == null ? DateTime.now().add(const Duration(days: 90)) : DateTime.parse(c.validTo);
  }

  @override
  void dispose() {
    for (final t in [_code, _desc, _value, _max, _min, _limit]) {
      t.dispose();
    }
    super.dispose();
  }

  String _iso(DateTime d) {
    String two(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)}T00:00:00';
  }

  String _show(DateTime d) => '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

  Future<void> _pickDate(bool from) async {
    final init = from ? _from : _to;
    final d = await showDatePicker(context: context, initialDate: init, firstDate: DateTime(2024), lastDate: DateTime(2032));
    if (d != null) setState(() { if (from) { _from = d; } else { _to = d; } });
  }

  Future<void> _save() async {
    final value = int.tryParse(_value.text.trim());
    final limit = int.tryParse(_limit.text.trim());
    final min = int.tryParse(_min.text.trim());
    if (_code.text.trim().isEmpty || value == null || limit == null || min == null) {
      setState(() => _error = 'Enter the code, discount, minimum order and number of uses (as numbers)');
      return;
    }
    if (!_to.isAfter(_from)) {
      setState(() => _error = 'End date must be after the start date');
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      await AdminBookingService.saveCoupon(widget.coupon?.id, {
        'code': _code.text.trim().toUpperCase(),
        'description': _desc.text.trim(),
        'discountType': _type,
        'discountValue': value,
        'maxDiscount': _max.text.trim().isEmpty ? null : int.tryParse(_max.text.trim()),
        'minOrderAmount': min,
        'usageLimit': limit,
        'validFrom': _iso(_from),
        'validTo': _iso(_to),
      });
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() { _error = errorMessage(e); _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, 20 + MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(widget.coupon == null ? 'Add coupon' : 'Edit coupon', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
          const SizedBox(height: 12),
          TextField(controller: _code, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Code')),
          const SizedBox(height: 10),
          TextField(controller: _desc, decoration: const InputDecoration(labelText: 'Description')),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: _type,
            decoration: const InputDecoration(labelText: 'Discount type'),
            items: const [DropdownMenuItem(value: 'PERCENT', child: Text('Percentage')), DropdownMenuItem(value: 'FIXED', child: Text('Fixed amount'))],
            onChanged: (v) => setState(() => _type = v ?? _type),
          ),
          const SizedBox(height: 10),
          TextField(controller: _value, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: _type == 'PERCENT' ? 'Discount (%)' : 'Discount (VND)')),
          const SizedBox(height: 10),
          TextField(controller: _max, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Maximum discount (VND, leave empty for no limit)')),
          const SizedBox(height: 10),
          TextField(controller: _min, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Minimum order (VND)')),
          const SizedBox(height: 10),
          TextField(controller: _limit, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Maximum number of uses')),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(child: OutlinedButton(onPressed: () => _pickDate(true), child: Text('From ${_show(_from)}'))),
            const SizedBox(width: 10),
            Expanded(child: OutlinedButton(onPressed: () => _pickDate(false), child: Text('To ${_show(_to)}'))),
          ]),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: AppColors.danger))),
          const SizedBox(height: 14),
          SizedBox(width: double.infinity, child: FilledButton(onPressed: _busy ? null : _save, child: Text(_busy ? 'Saving...' : 'Save'))),
        ]),
      ),
    );
  }
}
