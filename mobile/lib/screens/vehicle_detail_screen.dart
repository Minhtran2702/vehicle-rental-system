import 'dart:io';

import 'package:flutter/material.dart';

import '../core/config.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import '../core/upload_service.dart';
import '../core/theme.dart';
import '../vehicle/catalog_models.dart';
import '../vehicle/catalog_service.dart';
import '../vehicle/vehicle_models.dart';
import '../vehicle/vehicle_service.dart';
import '../widgets/status_badge.dart';

/// Trang quản lý một xe của chủ xe: thông tin, trạng thái, ảnh, tiện ích, vị trí.
class VehicleDetailScreen extends StatefulWidget {
  final String vehicleId;
  const VehicleDetailScreen({super.key, required this.vehicleId});

  @override
  State<VehicleDetailScreen> createState() => _VehicleDetailScreenState();
}

class _VehicleDetailScreenState extends State<VehicleDetailScreen> {
  VehicleDetail? _v;
  bool _loading = true;
  bool _busy = false; // đang gửi một thay đổi lên (hiện thanh chạy ở trên cùng)
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final v = await VehicleService.get(widget.vehicleId);
      if (!mounted) return;
      setState(() { _v = v; _loading = false; _error = null; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _error = errorMessage(e); _loading = false; });
    }
  }

  void _toast(String msg) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

  /// Chạy một thay đổi (đổi trạng thái, thêm ảnh...): bật thanh chạy, gọi API, cập nhật xe, báo kết quả.
  Future<void> _run(Future<VehicleDetail> Function() action, [String? okMessage]) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final v = await action();
      if (!mounted) return;
      setState(() => _v = v);
      if (okMessage != null) _toast(okMessage);
    } catch (e) {
      if (mounted) _toast(errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _edit() async {
    await context.push('/me/vehicles/${widget.vehicleId}/edit');
    if (mounted) _load();
  }

  // ---- các hộp thoại nhỏ ----
  Future<bool> _confirm(String message) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        content: Text(message),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('OK')),
        ],
      ),
    );
    return ok == true;
  }

  /// Hộp thoại hỏi một dòng chữ. Trả về chữ đã nhập, hoặc null nếu bấm Huỷ.
  Future<String?> _askText(String title, String label, String? Function(String) check) {
    final form = GlobalKey<FormState>();
    final c = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: Form(
          key: form,
          child: TextFormField(
            controller: c,
            autofocus: true,
            decoration: InputDecoration(labelText: label),
            validator: (v) => check((v ?? '').trim()),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(
            onPressed: () { if (form.currentState!.validate()) Navigator.pop(ctx, c.text.trim()); },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  Future<VehicleLocation?> _askLocation(VehicleLocation? cur) {
    final form = GlobalKey<FormState>();
    final lat = TextEditingController(text: cur?.latitude.toString() ?? '');
    final lng = TextEditingController(text: cur?.longitude.toString() ?? '');
    final addr = TextEditingController(text: cur?.address ?? '');
    double? parse(String s) => double.tryParse(s.trim().replaceAll(',', '.'));
    String? gps; // chữ trên nút GPS: trạng thái đang lấy / kết quả
    // Xin quyền rồi đọc toạ độ hiện tại điền vào 2 ô; trả về dòng thông báo cho nút.
    Future<String> fillGps(TextEditingController la, TextEditingController ln) async {
      try {
        if (!await Geolocator.isLocationServiceEnabled()) return 'GPS is off, please turn on location';
        var perm = await Geolocator.checkPermission();
        if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
        if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
          return 'Location permission not granted';
        }
        final p = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
        );
        la.text = p.latitude.toStringAsFixed(6);
        ln.text = p.longitude.toStringAsFixed(6);
        return 'Current location retrieved';
      } catch (_) {
        return 'Could not get location, please try again';
      }
    }
    const kb = TextInputType.numberWithOptions(decimal: true, signed: true);
    return showDialog<VehicleLocation>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Vehicle location'),
        content: StatefulBuilder(builder: (ctx, setSt) => Form(
          key: form,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            OutlinedButton.icon(
              icon: const Icon(Icons.my_location),
              label: Text(gps ?? 'Use current location (GPS)'),
              onPressed: () async {
                setSt(() => gps = 'Getting location...');
                final msg = await fillGps(lat, lng);
                setSt(() => gps = msg);
              },
            ),
            const SizedBox(height: 10),
            TextFormField(
              controller: addr,
              maxLength: 300,
              decoration: const InputDecoration(labelText: 'Pickup address (house number, street)'),
            ),
            TextFormField(
              controller: lat,
              keyboardType: kb,
              decoration: const InputDecoration(labelText: 'Latitude (-90 to 90)'),
              validator: (v) {
                final n = parse(v ?? '');
                if (n == null) return 'Please enter a number';
                return (n < -90 || n > 90) ? 'From -90 to 90' : null;
              },
            ),
            const SizedBox(height: 10),
            TextFormField(
              controller: lng,
              keyboardType: kb,
              decoration: const InputDecoration(labelText: 'Longitude (-180 to 180)'),
              validator: (v) {
                final n = parse(v ?? '');
                if (n == null) return 'Please enter a number';
                return (n < -180 || n > 180) ? 'From -180 to 180' : null;
              },
            ),
            const SizedBox(height: 8),
            const Text('Example for Ho Chi Minh City: 10.7769, 106.7009', style: TextStyle(fontSize: 12, color: AppColors.muted)),
          ]),
        )),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              if (form.currentState!.validate()) Navigator.pop(ctx, VehicleLocation(parse(lat.text)!, parse(lng.text)!, addr.text.trim().isEmpty ? null : addr.text.trim()));
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  // ---- các thao tác ----
  /// Chọn nhiều ảnh một lúc; mỗi ảnh được nhận diện là ô tô mới cho tải lên.
  Future<void> _addImage() async {
    if (_busy) return;
    final remaining = 10 - (_v?.images.length ?? 0);
    if (remaining <= 0) {
      _toast('Up to 10 photos per vehicle');
      return;
    }
    setState(() => _busy = true);
    try {
      final batch = await UploadService.pickManyAndUpload(carOnly: true, maxCount: remaining);
      var added = 0;
      for (final url in batch.urls) {
        try {
          final v = await VehicleService.addImage(widget.vehicleId, url);
          if (!mounted) return;
          setState(() => _v = v);
          added++;
        } catch (e) {
          batch.rejected.add(RejectedPhoto(name: 'Photos', path: '', message: errorMessage(e)));
        }
      }
      if (!mounted) return;
      if (batch.rejected.isNotEmpty) {
        await _showRejected(batch, added);
      } else if (added > 0) {
        _toast('Added ${added} photos');
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Bảng báo các ảnh bị loại: ảnh nhỏ, tên file, thanh % giống ô tô so với ngưỡng cần đạt.
  Future<void> _showRejected(UploadBatch batch, int added) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.85),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: AppColors.line, borderRadius: BorderRadius.circular(4)))),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: const Color(0xFFFEECEC), borderRadius: BorderRadius.circular(14)),
                child: Row(children: [
                  const CircleAvatar(radius: 20, backgroundColor: Color(0xFFFAD1D1), child: Icon(Icons.block, color: AppColors.danger)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${batch.rejected.length} photos were not uploaded', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: AppColors.danger)),
                      const SizedBox(height: 2),
                      Text(added > 0 ? 'Added ${added} valid photos. The photos below were not recognized as cars.' : 'The system did not recognize this as a car photo.',
                          style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                    ]),
                  ),
                ]),
              ),
              const SizedBox(height: 14),
              Flexible(
                child: ListView(shrinkWrap: true, children: [
                  for (final r in batch.rejected)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Row(children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: SizedBox(
                            width: 76,
                            height: 56,
                            child: r.path.isEmpty
                                ? Container(color: AppColors.brandSoft, child: const Icon(Icons.image_not_supported_outlined, color: AppColors.muted))
                                : Image.file(File(r.path), fit: BoxFit.cover, errorBuilder: (_, __, ___) => Container(color: AppColors.brandSoft)),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(r.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            const SizedBox(height: 6),
                            Text(r.message, style: const TextStyle(fontSize: 12, color: AppColors.danger)),
                          ]),
                        ),
                      ]),
                    ),
                  if (batch.skipped > 0)
                    Text('${batch.skipped} photos were skipped because a vehicle can have at most 10 photos.', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                ]),
              ),
              const SizedBox(height: 8),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: AppColors.background, borderRadius: BorderRadius.circular(12)),
                child: const Text('Tip: photograph the whole car in good light with nothing blocking it; avoid screenshots or close-ups of small details.',
                    style: TextStyle(fontSize: 12, color: AppColors.muted)),
              ),
              const SizedBox(height: 12),
              SizedBox(width: double.infinity, height: 48, child: FilledButton(onPressed: () => Navigator.pop(ctx), child: const Text('Got it'))),
            ]),
          ),
        ),
      ),
    );
  }

  Future<void> _removeImage(VehicleImage img) async {
    if (!await _confirm('Delete this photo?')) return;
    _run(() => VehicleService.removeImage(widget.vehicleId, img.id), 'Photo deleted');
  }

  Future<void> _addFeature(VehicleDetail v) async {
    if (v.features.length >= 30) return _toast('Maximum 30 features');
    final name = await _askText('Add feature', 'Feature name', (s) {
      if (s.isEmpty) return 'Please enter a feature name';
      return s.length > 50 ? 'Maximum 50 characters' : null;
    });
    if (name == null) return;
    if (v.features.any((f) => f.toLowerCase() == name.toLowerCase())) return _toast('This feature already exists');
    _run(() => VehicleService.saveFeatures(widget.vehicleId, [...v.features, name]), 'Feature added');
  }

  Future<void> _editLocation(VehicleDetail v) async {
    final loc = await _askLocation(v.location);
    if (loc == null) return;
    _run(() => VehicleService.saveLocation(widget.vehicleId, loc), 'Location saved');
  }

  // ---- giao diện ----
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Manage vehicle'),
        actions: [
          if (_v != null) IconButton(tooltip: 'Edit details', icon: const Icon(Icons.edit_outlined), onPressed: _edit),
        ],
      ),
      body: _body(),
    );
  }

  Widget _body() {
    if (_loading) return const Center(child: CircularProgressIndicator());
    final v = _v;
    if (v == null) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(_error ?? 'Could not load the vehicle', style: const TextStyle(color: AppColors.danger)),
          TextButton(
            onPressed: () { setState(() { _loading = true; _error = null; }); _load(); },
            child: const Text('Try again'),
          ),
        ]),
      );
    }
    return Column(
      children: [
        if (_busy) const LinearProgressIndicator(minHeight: 3),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              _infoCard(v),
              const SizedBox(height: 20),
              _sectionTitle('Photos (${v.images.length})', 'Add photos', Icons.add_photo_alternate_outlined, _addImage),
              _images(v),
              const SizedBox(height: 20),
              _sectionTitle('Features', null, null, null),
              _features(v),
              const SizedBox(height: 20),
              _sectionTitle('Location', v.location == null ? 'Set location' : 'Change location', Icons.place_outlined, () => _editLocation(v)),
              Text(
                v.location == null
                    ? 'Location not set'
                    : ((v.location!.address ?? '').isNotEmpty
                        ? v.location!.address!
                        : 'Latitude ${v.location!.latitude.toStringAsFixed(5)}, longitude ${v.location!.longitude.toStringAsFixed(5)}'),
                style: const TextStyle(color: AppColors.muted),
              ),
              const SizedBox(height: 20),
              _sectionTitle('Reviews', null, null, null),
              _OwnerReviews(vehicleId: v.id.toString()),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ],
    );
  }

  Widget _sectionTitle(String title, String? action, IconData? icon, VoidCallback? onTap) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Expanded(child: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
          if (action != null) TextButton.icon(onPressed: _busy ? null : onTap, icon: Icon(icon, size: 18), label: Text(action)),
        ],
      ),
    );
  }

  Widget _infoCard(VehicleDetail v) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(v.name, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text('${v.licensePlate} · ${v.brand} · ${v.category} · ${v.seats} seats',
                style: const TextStyle(color: AppColors.muted)),
            Text('${transmissionLabel(v.transmission)} · ${fuelLabel(v.fuelType)} · ${v.year} · ${v.mileage} km',
                style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 10),
            Text('${vnd(v.pricePerDay)} / day', style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w700, fontSize: 18)),
            if (v.description != null && v.description!.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(v.description!),
            ],
            const Divider(height: 28),
            // Wrap: màn hẹp thì nhãn "Change status" tự xuống dòng thay vì tràn khỏi khung
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 4,
              children: [
                StatusBadge(status: v.status, label: statusLabel(v.status)),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text('Change status: ', style: TextStyle(color: AppColors.muted, fontSize: 12)),
                    DropdownButton<String>(
                      value: v.status,
                      isDense: true,
                      underline: const SizedBox(),
                      items: const [
                        DropdownMenuItem(value: 'ACTIVE', child: Text('Available for rent')),
                        DropdownMenuItem(value: 'INACTIVE', child: Text('Hidden')),
                        DropdownMenuItem(value: 'MAINTENANCE', child: Text('Maintenance')),
                      ],
                      onChanged: _busy ? null : (s) => _run(() => VehicleService.setStatus(v.id, s!), 'Status changed'),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _images(VehicleDetail v) {
    if (v.images.isEmpty) {
      return const Text('No photos yet. Cars with nice photos get rented more easily.', style: TextStyle(color: AppColors.muted));
    }
    return SizedBox(
      height: 140,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        itemCount: v.images.length,
        itemBuilder: (_, i) {
          final img = v.images[i];
          return Container(
            width: 200,
            margin: const EdgeInsets.only(right: 10),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.network(
                    AppConfig.fullUrl(img.imageUrl),
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => Container(color: AppColors.brandSoft, child: const Icon(Icons.broken_image, color: AppColors.muted)),
                  ),
                  if (img.primaryImage)
                    Positioned(
                      left: 8,
                      top: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(color: AppColors.brand, borderRadius: BorderRadius.circular(10)),
                        child: const Text('Cover photo', style: TextStyle(color: Colors.white, fontSize: 11)),
                      ),
                    ),
                  Positioned(
                    right: 4,
                    top: 4,
                    child: Container(
                      decoration: const BoxDecoration(color: Colors.black45, shape: BoxShape.circle),
                      child: PopupMenuButton<String>(
                        icon: const Icon(Icons.more_vert, color: Colors.white, size: 20),
                        padding: EdgeInsets.zero,
                        onSelected: (s) {
                          if (s == 'primary') {
                            _run(() => VehicleService.setPrimaryImage(v.id, img.id), 'Set as cover photo');
                          } else {
                            _removeImage(img);
                          }
                        },
                        itemBuilder: (_) => [
                          if (!img.primaryImage) const PopupMenuItem(value: 'primary', child: Text('Set as cover photo')),
                          const PopupMenuItem(value: 'delete', child: Text('Delete photo')),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _features(VehicleDetail v) {
    return Wrap(
      spacing: 8,
      runSpacing: 4,
      children: [
        for (final f in v.features)
          InputChip(
            label: Text(f),
            onDeleted: _busy
                ? null
                : () => _run(() => VehicleService.saveFeatures(v.id, v.features.where((x) => x != f).toList()), 'Feature deleted'),
          ),
        ActionChip(
          avatar: const Icon(Icons.add, size: 18),
          label: const Text('Add'),
          onPressed: _busy ? null : () => _addFeature(v),
        ),
      ],
    );
  }
}

/// Danh sách đánh giá của xe, hiện cho chủ xe trong màn hình quản lý xe.
class _OwnerReviews extends StatefulWidget {
  final String vehicleId;
  const _OwnerReviews({required this.vehicleId});
  @override
  State<_OwnerReviews> createState() => _OwnerReviewsState();
}

class _OwnerReviewsState extends State<_OwnerReviews> {
  late final Future<CatalogReviews> _f = CatalogService.reviews(widget.vehicleId);

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<CatalogReviews>(
      future: _f,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) {
          return const Padding(padding: EdgeInsets.all(12), child: Center(child: CircularProgressIndicator()));
        }
        if (snap.hasError || snap.data == null) {
          return const Text('Could not load reviews', style: TextStyle(color: AppColors.muted));
        }
        final d = snap.data!;
        if (d.reviews.isEmpty) return const Text('No reviews yet', style: TextStyle(color: AppColors.muted));
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('${d.total} reviews • ${d.average.toStringAsFixed(1)} ★', style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 8),
            for (final r in d.reviews)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(r.customerName, style: const TextStyle(fontWeight: FontWeight.w600)),
                          Text(r.createdAt, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                        ],
                      ),
                      Text('★' * r.rating + '☆' * (5 - r.rating), style: const TextStyle(color: Colors.amber)),
                      if ((r.comment ?? '').isNotEmpty) Text(r.comment!),
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
