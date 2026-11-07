import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/config.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../vehicle/catalog_models.dart';
import '../vehicle/catalog_service.dart';
import '../vehicle/report_service.dart';
import '../core/api_client.dart';
import '../widgets/heart_button.dart';
import '../widgets/star_rating.dart';

/// Chi tiết xe cho người thuê (khác màn "quản lý xe" của chủ xe): ảnh, thông số, tiện ích, vị trí, đánh giá và nút Đặt xe.
class VehiclePublicScreen extends StatefulWidget {
  final String vehicleId;
  final bool openReviews; // true: mở xong thì tự kéo xuống phần đánh giá (vào từ thông báo)
  const VehiclePublicScreen({super.key, required this.vehicleId, this.openReviews = false});

  @override
  State<VehiclePublicScreen> createState() => _VehiclePublicScreenState();
}

class _VehiclePublicScreenState extends State<VehiclePublicScreen> {
  CatalogDetail? _v;
  CatalogReviews? _reviews;
  String? _error;
  int _shot = 0;
  final _scroll = ScrollController();
  final _reviewsKey = GlobalKey();
  bool _scrolled = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final v = await CatalogService.detail(widget.vehicleId);
      if (!mounted) return;
      setState(() => _v = v);
      // Đánh giá tải sau, lỗi thì chỉ ẩn phần đánh giá
      try {
        final r = await CatalogService.reviews(widget.vehicleId);
        if (mounted) setState(() => _reviews = r);
      } catch (_) {}
      _scrollToReviews();
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  /// Kéo xuống phần đánh giá: nhảy xuống cuối cho ListView dựng phần đó, rồi căn đầu phần đánh giá lên trên.
  void _scrollToReviews() {
    if (!widget.openReviews || _scrolled || !mounted) return;
    _scrolled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients) return;
      _scroll.jumpTo(_scroll.position.maxScrollExtent);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _reviewsKey.currentContext;
        if (!mounted || ctx == null) return;
        Scrollable.ensureVisible(ctx, duration: const Duration(milliseconds: 400), alignment: 0.0);
      });
    });
  }

  /// Hộp thoại báo cáo xe vi phạm: chọn lý do, mô tả thêm, gửi cho quản trị viên.
  Future<void> _openReport(String vehicleId) async {
    String reason = 'FAKE_INFO';
    final desc = TextEditingController();
    final formKey = GlobalKey<FormState>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          title: const Text('Report a vehicle'),
          content: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    value: reason,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Reason'),
                    items: [for (final e in reportReasons.entries) DropdownMenuItem(value: e.key, child: Text(e.value, overflow: TextOverflow.ellipsis))],
                    onChanged: (v) => setS(() => reason = v ?? reason),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: desc,
                    maxLines: 4,
                    maxLength: 1000,
                    decoration: InputDecoration(labelText: reason == 'OTHER' ? 'Description (required)' : 'Additional description (optional)'),
                    validator: (v) => reason == 'OTHER' && (v == null || v.trim().length < 10) ? 'Please describe in more detail (at least 10 characters)' : null,
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () { if (formKey.currentState!.validate()) Navigator.pop(ctx, true); }, child: const Text('Submit report')),
          ],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await ReportService.report(vehicleId, reason, desc.text.trim());
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Report sent, thank you')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorMessage(e)), backgroundColor: AppColors.danger));
    }
  }

  @override
  Widget build(BuildContext context) {
    final v = _v;
    if (_error != null) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.danger)),
              const SizedBox(height: 12),
              OutlinedButton(onPressed: _load, child: const Text('Try again')),
            ]),
          ),
        ),
      );
    }
    if (v == null) return Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator()));

    final me = context.watch<AuthProvider>().user?.id;
    final mine = me != null && me == v.ownerId;
    final canBook = v.status == 'ACTIVE' && !mine;

    return Scaffold(
      appBar: AppBar(
        title: Text(v.name, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink, fontSize: 18)),
        actions: [
          HeartButton(vehicleId: v.id, plain: true),
          if (me != null && !mine)
            PopupMenuButton<String>(
              onSelected: (_) => _openReport(v.id),
              itemBuilder: (_) => const [PopupMenuItem(value: 'report', child: Text('Report this vehicle'))],
            ),
        ],
      ),
      body: ListView(
        controller: _scroll,
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          _gallery(v),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${v.name} ${v.year}', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: AppColors.ink)),
                const SizedBox(height: 6),
                Row(children: [
                  StarRating(value: v.rating.round(), size: 18),
                  const SizedBox(width: 8),
                  Text(v.reviewCount > 0 ? '${v.rating.toStringAsFixed(1)} (${v.reviewCount} reviews)' : 'No reviews yet',
                      style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                ]),
                const SizedBox(height: 16),
                _specs(v),
                if ((v.description ?? '').isNotEmpty) ...[
                  _heading('Description'),
                  Text(v.description!, style: const TextStyle(color: AppColors.text, height: 1.4)),
                ],
                if (v.features.isNotEmpty) ...[
                  _heading('Features'),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final f in v.features)
                      Chip(label: Text(f, style: const TextStyle(fontSize: 13)), backgroundColor: AppColors.brandSoft, side: BorderSide.none),
                  ]),
                ],
                _heading('Pickup location'),
                _location(v),
                if (v.ownerName != null) ...[
                  _heading('Owner'),
                  Row(children: [
                    CircleAvatar(backgroundColor: AppColors.brandSoft, child: Text(v.ownerName!.isEmpty ? '?' : v.ownerName![0].toUpperCase(), style: const TextStyle(color: AppColors.ink, fontWeight: FontWeight.w700))),
                    const SizedBox(width: 12),
                    Text(v.ownerName!, style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.ink)),
                  ]),
                ],
                KeyedSubtree(key: _reviewsKey, child: _heading('Reviews')),
                _reviewsBlock(),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 10),
          decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
          child: Row(children: [
            Expanded(
              child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(vnd(v.pricePerDay), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.ink)),
                Text('/ day · deposit ${vnd(v.securityDeposit)}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              ]),
            ),
            const SizedBox(width: 12),
            if (canBook)
              FilledButton(
                style: FilledButton.styleFrom(backgroundColor: AppColors.brass, foregroundColor: AppColors.ink, padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14)),
                onPressed: () => context.push('/me/book/${v.id}'),
                child: const Text('Book now', style: TextStyle(fontWeight: FontWeight.w800)),
              )
            else
              Flexible(
                child: Text(
                  mine ? 'This is your vehicle' : (v.status == 'MAINTENANCE' ? 'Vehicle is under maintenance' : 'Vehicle is not available for rent'),
                  textAlign: TextAlign.right,
                  style: const TextStyle(color: AppColors.muted, fontWeight: FontWeight.w600),
                ),
              ),
          ]),
        ),
      ),
    );
  }

  Widget _heading(String t) => Padding(
        padding: const EdgeInsets.only(top: 22, bottom: 10),
        child: Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.ink)),
      );

  Widget _gallery(CatalogDetail v) {
    if (v.images.isEmpty) {
      return const AspectRatio(
        aspectRatio: 16 / 10,
        child: ColoredBox(color: AppColors.brandSoft, child: Center(child: Icon(Icons.directions_car, size: 72, color: AppColors.brand))),
      );
    }
    return Stack(children: [
      AspectRatio(
        aspectRatio: 16 / 10,
        child: PageView.builder(
          itemCount: v.images.length,
          onPageChanged: (i) => setState(() => _shot = i),
          itemBuilder: (_, i) => ColoredBox(
            color: AppColors.brandSoft,
            child: Image.network(
              AppConfig.fullUrl(v.images[i]),
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => const Center(child: Icon(Icons.directions_car, size: 64, color: AppColors.brand)),
            ),
          ),
        ),
      ),
      Positioned(
        left: 12,
        top: 12,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(color: AppColors.ink.withValues(alpha: 0.75), borderRadius: BorderRadius.circular(999)),
          child: Text(v.category, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600)),
        ),
      ),
      if (v.images.length > 1)
        Positioned(
          bottom: 10,
          left: 0,
          right: 0,
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            for (var i = 0; i < v.images.length; i++)
              Container(
                width: i == _shot ? 18 : 7,
                height: 7,
                margin: const EdgeInsets.symmetric(horizontal: 3),
                decoration: BoxDecoration(color: i == _shot ? Colors.white : Colors.white54, borderRadius: BorderRadius.circular(8)),
              ),
          ]),
        ),
    ]);
  }

  Widget _specs(CatalogDetail v) {
    final items = <(IconData, String, String)>[
      (Icons.airline_seat_recline_normal, 'Seats', '${v.seats} seats'),
      (Icons.settings_outlined, 'Transmission', transmissionNames[v.transmission] ?? v.transmission),
      (Icons.local_gas_station_outlined, 'Fuel', fuelNames[v.fuelType] ?? v.fuelType),
      (Icons.calendar_today_outlined, 'Year', '${v.year}'),
      (Icons.speed, 'Mileage', '${v.mileage} km'),
      (Icons.palette_outlined, 'Color', v.color ?? 'Unknown'),
    ];
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 3.2,
      children: [
        for (final it in items)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.line)),
            child: Row(children: [
              Icon(it.$1, size: 20, color: AppColors.brand),
              const SizedBox(width: 10),
              Expanded(
                child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(it.$2, style: const TextStyle(fontSize: 11, color: AppColors.muted)),
                  Text(it.$3, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink)),
                ]),
              ),
            ]),
          ),
      ],
    );
  }

  /// Vị trí nhận xe: chỉ hiện địa chỉ chữ (số nhà, tên đường) do chủ xe nhập.
  Widget _location(CatalogDetail v) {
    final addr = v.address?.trim() ?? '';
    if (addr.isEmpty) {
      return const Text('The owner has not provided an address. You can arrange a pickup location with the owner when booking.', style: TextStyle(color: AppColors.muted));
    }
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Icon(Icons.location_on_outlined, color: AppColors.brand),
      const SizedBox(width: 8),
      Expanded(child: Text(addr, style: const TextStyle(color: AppColors.ink, height: 1.4))),
    ]);
  }

  Widget _reviewsBlock() {
    final r = _reviews;
    if (r == null || r.total == 0) return const Text('This vehicle has no reviews yet.', style: TextStyle(color: AppColors.muted));
    final dist = [for (final n in [5, 4, 3, 2, 1]) (n, r.reviews.where((x) => x.rating == n).length)];
    final maxC = dist.map((d) => d.$2).fold<int>(1, math.max);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(r.average.toStringAsFixed(1), style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w800, color: AppColors.ink)),
          StarRating(value: r.average.round(), size: 16),
          const SizedBox(height: 4),
          Text('${r.total} reviews', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
        const SizedBox(width: 20),
        Expanded(
          child: Column(children: [
            for (final d in dist)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Row(children: [
                  SizedBox(width: 12, child: Text('${d.$1}', style: const TextStyle(fontSize: 12, color: AppColors.muted))),
                  const Icon(Icons.star, size: 12, color: AppColors.star),
                  const SizedBox(width: 6),
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(value: d.$2 / maxC, minHeight: 7, backgroundColor: AppColors.line, color: AppColors.star),
                    ),
                  ),
                  SizedBox(width: 22, child: Text('${d.$2}', textAlign: TextAlign.right, style: const TextStyle(fontSize: 12, color: AppColors.muted))),
                ]),
              ),
          ]),
        ),
      ]),
      const SizedBox(height: 14),
      for (final x in r.reviews)
        Container(
          width: double.infinity,
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.line)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(x.customerName, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink))),
              Text(x.createdAt, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
            ]),
            const SizedBox(height: 4),
            StarRating(value: x.rating, size: 14),
            if ((x.comment ?? '').isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(x.comment!, style: const TextStyle(color: AppColors.text)),
            ],
          ]),
        ),
    ]);
  }
}
