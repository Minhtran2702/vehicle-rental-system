import 'package:flutter/material.dart';

import '../core/config.dart';
import 'package:go_router/go_router.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../vehicle/vehicle_models.dart';
import '../vehicle/vehicle_service.dart';
import '../widgets/status_badge.dart';

/// Danh sách xe của chủ xe. Bấm vào xe để quản lý, bấm + để đăng xe mới.
class MyVehiclesScreen extends StatefulWidget {
  const MyVehiclesScreen({super.key});

  @override
  State<MyVehiclesScreen> createState() => _MyVehiclesScreenState();
}

class _MyVehiclesScreenState extends State<MyVehiclesScreen> {
  List<MyVehicle>? _items;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await VehicleService.listMine();
      if (!mounted) return;
      setState(() { _items = list; _loading = false; _error = null; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _error = errorMessage(e); _loading = false; });
    }
  }

  void _toast(String msg) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

  // Mở một màn khác, quay lại thì tải lại danh sách (vì xe có thể vừa được thêm/sửa)
  Future<void> _open(String path) async {
    await context.push(path);
    if (mounted) _load();
  }

  Future<void> _setStatus(MyVehicle v, String status) async {
    try {
      await VehicleService.setStatus(v.id, status);
      if (!mounted) return;
      _toast('Changed "${v.name}" to: ${statusLabel(status)}');
      _load();
    } catch (e) {
      if (mounted) _toast(errorMessage(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('My vehicles')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _open('/me/vehicles/new'),
        icon: const Icon(Icons.add),
        label: const Text('List a car'),
      ),
      body: _body(),
    );
  }

  Widget _body() {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_items == null) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(_error ?? 'Could not load the vehicle list', style: const TextStyle(color: AppColors.danger)),
          TextButton(
            onPressed: () { setState(() { _loading = true; _error = null; }); _load(); },
            child: const Text('Try again'),
          ),
        ]),
      );
    }
    if (_items!.isEmpty) {
      return const Center(child: Text('You have not listed any vehicles. Tap "List a car" to get started.', style: TextStyle(color: AppColors.muted)));
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
        itemCount: _items!.length,
        itemBuilder: (_, i) => _vehicleCard(_items![i]),
      ),
    );
  }

  /// "2026-11-07T13:05:00" -> "13:05 07/11"
  String _short(String iso) => iso.length < 16 ? iso : '${iso.substring(11, 16)} ${iso.substring(8, 10)}/${iso.substring(5, 7)}';

  Widget _vehicleCard(MyVehicle v) {
    return Card(
      clipBehavior: Clip.antiAlias, // cắt ảnh theo góc bo của thẻ
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: () => _open('/me/vehicles/${v.id}'),
        child: Row(
          children: [
            SizedBox(
              width: 110,
              height: 120,
              child: v.coverImageUrl == null
                  ? Container(color: AppColors.brandSoft, child: const Icon(Icons.directions_car, size: 40, color: AppColors.brand))
                  : Image.network(
                AppConfig.fullUrl(v.coverImageUrl!),
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => Container(color: AppColors.brandSoft, child: const Icon(Icons.broken_image, color: AppColors.muted)),
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(v.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                    const SizedBox(height: 2),
                    Text('${v.licensePlate} · ${v.seats} seats · ${transmissionLabel(v.transmission)}',
                        style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    const SizedBox(height: 6),
                    Text('${vnd(v.pricePerDay)} / day', style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 6),
                    if (v.status == 'ACTIVE' && v.busyUntil != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(color: const Color(0xFFFFEDD5), borderRadius: BorderRadius.circular(999)),
                        child: Text('Rented · until ${_short(v.busyUntil!)}',
                            style: const TextStyle(color: Color(0xFFC2410C), fontWeight: FontWeight.w700, fontSize: 12)),
                      )
                    else
                      StatusBadge(status: v.status, label: v.status == 'ACTIVE' ? 'Ready to rent' : statusLabel(v.status)),
                  ],
                ),
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'Change status',
              onSelected: (s) => _setStatus(v, s),
              itemBuilder: (_) => const [
                PopupMenuItem(value: 'ACTIVE', child: Text('Available for rent')),
                PopupMenuItem(value: 'INACTIVE', child: Text('Hidden')),
                PopupMenuItem(value: 'MAINTENANCE', child: Text('Under maintenance')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}