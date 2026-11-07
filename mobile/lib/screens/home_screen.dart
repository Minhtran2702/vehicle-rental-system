import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/theme.dart';
import '../vehicle/catalog_models.dart';
import '../vehicle/catalog_service.dart';
import '../vehicle/vehicle_service.dart';
import '../widgets/car_card.dart';

/// Trang chủ: lời chào, ô tìm xe, các loại xe (bấm để sang tab Tìm xe) và danh sách xe nổi bật (xếp theo đánh giá).
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<String> _categories = [];
  List<CatalogCard> _featured = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await CatalogService.search(const CatalogFilter(sort: 'rating'), size: 6);
      if (!mounted) return;
      setState(() => _featured = page.items);
      try {
        final cats = await VehicleService.categories();
        if (mounted) setState(() => _categories = [for (final c in cats) c.name]);
      } catch (_) {}
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 64,
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Image.asset('assets/images/logo_icon.png', height: 28),
            const SizedBox(width: 8),
            const Text('Car Rental', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20, color: AppColors.ink)),
          ],
        ),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
          children: [
            _hero(context),
            const SizedBox(height: 22),
            if (_categories.isNotEmpty)
              SizedBox(
                height: 40,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    for (final c in _categories) _categoryChip(c),
                  ],
                ),
              ),
            const SizedBox(height: 20),
            const Text('Featured cars', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.ink)),
            const SizedBox(height: 14),
            if (_loading)
              const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
            else if (_error != null)
              Column(children: [
                Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.danger)),
                const SizedBox(height: 8),
                OutlinedButton(onPressed: _load, child: const Text('Try again')),
              ])
            else
              for (final v in _featured) ...[
                CarCard(v: v, onTap: () => context.push('/vehicles/${v.id}')),
                const SizedBox(height: 16),
              ],
          ],
        ),
      ),
    );
  }


  /// Nút loại xe: bấm để sang tab Tìm xe với đúng loại đó.
  Widget _categoryChip(String c) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: Center(
        child: Material(
          color: Colors.white,
          shape: const StadiumBorder(side: BorderSide(color: AppColors.line)),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: () => context.go('/vehicles?category=${Uri.encodeQueryComponent(c)}'),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
              child: Text(
                c,
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.text),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _hero(BuildContext context) {
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: AppColors.ink, borderRadius: BorderRadius.circular(24)),
      child: Stack(
        children: [
          // Logo mờ ở góc: nhắc lại thẻ chìa khoá của thương hiệu
          Positioned(
            right: -36,
            top: -6,
            child: ColorFiltered(
              colorFilter: ColorFilter.mode(Colors.white.withValues(alpha: 0.09), BlendMode.srcIn),
              child: Image.asset('assets/images/logo_icon.png', width: 210),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(22),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Self-drive rentals,\nget the keys and go',
                  style: TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800, height: 1.2),
                ),
                const SizedBox(height: 8),
                const Text('Pick a car, pick your dates, get the keys.', style: TextStyle(color: Color(0xFFB9CBE0))),
                const SizedBox(height: 20),
                Material(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: () => context.go('/vehicles'),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 16, vertical: 15),
                      child: Row(
                        children: [
                          Icon(Icons.search, color: AppColors.muted),
                          SizedBox(width: 10),
                          Text('What car would you like to rent?', style: TextStyle(color: AppColors.muted)),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
