import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/theme.dart';
import '../vehicle/catalog_models.dart';
import '../vehicle/catalog_service.dart';
import '../vehicle/vehicle_models.dart';
import '../vehicle/vehicle_service.dart';
import '../widgets/car_card.dart';

/// Tab "Tìm xe": ô tìm kiếm, bộ lọc (bottom sheet), sắp xếp, danh sách cuộn vô hạn.
class VehiclesScreen extends StatefulWidget {
  final CatalogFilter initial;
  const VehiclesScreen({super.key, this.initial = const CatalogFilter()});

  @override
  State<VehiclesScreen> createState() => _VehiclesScreenState();
}

class _VehiclesScreenState extends State<VehiclesScreen> {
  static const _pageSize = 12;
  static const _sorts = {
    'newest': 'Newest',
    'price_asc': 'Price: low to high',
    'price_desc': 'Price: high to low',
    'rating': 'Top rated',
  };

  late CatalogFilter _f = widget.initial;
  late final TextEditingController _q = TextEditingController(text: widget.initial.q);
  final _scroll = ScrollController();
  final List<CatalogCard> _items = [];
  int _page = 0;
  int _totalPages = 1;
  int _total = 0;
  bool _loading = false;
  bool _firstLoad = true;
  String? _error;
  Timer? _debounce; // chờ người dùng ngừng gõ rồi mới tìm
  int _reqId = 0; // bỏ kết quả của lần tìm cũ nếu đã có lần tìm mới hơn

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 300) _loadMore();
    });
    _reload();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _q.dispose();
    _scroll.dispose();
    super.dispose();
  }

  /// Tìm lại từ trang đầu (đổi từ khoá, bộ lọc, cách sắp xếp, kéo để làm mới).
  Future<void> _reload() async {
    final id = ++_reqId;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final p = await CatalogService.search(_f, page: 0, size: _pageSize);
      if (!mounted || id != _reqId) return;
      setState(() {
        _items
          ..clear()
          ..addAll(p.items);
        _page = 0;
        _totalPages = p.totalPages;
        _total = p.totalItems;
        _firstLoad = false;
      });
    } catch (e) {
      if (mounted && id == _reqId) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted && id == _reqId) setState(() => _loading = false);
    }
  }

  Future<void> _loadMore() async {
    if (_loading || _page + 1 >= _totalPages) return;
    setState(() => _loading = true);
    try {
      final p = await CatalogService.search(_f, page: _page + 1, size: _pageSize);
      if (!mounted) return;
      setState(() {
        _items.addAll(p.items);
        _page = p.page;
        _totalPages = p.totalPages;
      });
    } catch (_) {
      // giữ nguyên danh sách đang có, lần cuộn sau thử lại
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _apply(CatalogFilter f) {
    _f = f;
    _reload();
  }

  Future<void> _openFilter() async {
    final r = await showModalBottomSheet<CatalogFilter>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _FilterSheet(current: _f),
    );
    if (r != null) _apply(r);
  }

  @override
  Widget build(BuildContext context) {
    final n = _f.activeCount;
    return Scaffold(
      appBar: AppBar(title: const Text('Find a car', style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink))),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _q,
                    textInputAction: TextInputAction.search,
                    onSubmitted: (v) {
                      _debounce?.cancel();
                      _apply(_f.copyWith(q: v.trim()));
                    },
                    onChanged: (v) {
                      setState(() {}); // cập nhật nút xoá (X)
                      _debounce?.cancel();
                      _debounce = Timer(const Duration(milliseconds: 350), () => _apply(_f.copyWith(q: v.trim())));
                    },
                    decoration: InputDecoration(
                      hintText: 'Brand, model, category…',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: _q.text.isEmpty
                          ? null
                          : IconButton(
                              icon: const Icon(Icons.close),
                              onPressed: () {
                                _q.clear();
                                _apply(_f.copyWith(q: ''));
                              },
                            ),
                      filled: true,
                      fillColor: Colors.white,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: AppColors.line)),
                      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: AppColors.line)),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Badge(
                  isLabelVisible: n > 0,
                  label: Text('$n'),
                  child: IconButton.filledTonal(onPressed: _openFilter, icon: const Icon(Icons.tune)),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 8, 4),
            child: Row(
              children: [
                Expanded(child: Text(_firstLoad ? '' : '${_total} matching vehicles', style: const TextStyle(color: AppColors.muted, fontSize: 13))),
                PopupMenuButton<String>(
                  initialValue: _f.sort,
                  onSelected: (v) => _apply(_f.copyWith(sort: v)),
                  itemBuilder: (_) => [for (final e in _sorts.entries) PopupMenuItem(value: e.key, child: Text(e.value))],
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.swap_vert, size: 18, color: AppColors.brand),
                      const SizedBox(width: 4),
                      Text(_sorts[_f.sort] ?? '', style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w600, fontSize: 13)),
                    ]),
                  ),
                ),
              ],
            ),
          ),
          Expanded(child: _body()),
        ],
      ),
    );
  }

  Widget _body() {
    if (_firstLoad && _loading) return const Center(child: CircularProgressIndicator());
    if (_error != null && _items.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.danger)),
            const SizedBox(height: 12),
            OutlinedButton(onPressed: _reload, child: const Text('Try again')),
          ]),
        ),
      );
    }
    if (_items.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.directions_car_outlined, size: 48, color: AppColors.muted),
            const SizedBox(height: 8),
            const Text('No matching vehicles', style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink)),
            const SizedBox(height: 4),
            const Text('Try removing some filters or changing the rental dates.', style: TextStyle(color: AppColors.muted)),
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: () {
                _q.clear();
                _apply(const CatalogFilter());
              },
              child: const Text('Clear filters'),
            ),
          ]),
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _reload,
      child: ListView.separated(
        controller: _scroll,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        itemCount: _items.length + (_page + 1 < _totalPages ? 1 : 0),
        separatorBuilder: (_, __) => const SizedBox(height: 16),
        itemBuilder: (_, i) {
          if (i >= _items.length) {
            return const Padding(padding: EdgeInsets.all(12), child: Center(child: CircularProgressIndicator(strokeWidth: 2)));
          }
          final v = _items[i];
          return CarCard(v: v, onTap: () => context.push('/vehicles/${v.id}'));
        },
      ),
    );
  }
}

/// Bảng lọc kéo từ dưới lên. "Áp dụng" trả về điều kiện mới, "Xoá lọc" trả về bộ lọc rỗng (giữ từ khoá và cách sắp xếp).
class _FilterSheet extends StatefulWidget {
  final CatalogFilter current;
  const _FilterSheet({required this.current});

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late String? _category = widget.current.category;
  late String? _brand = widget.current.brand;
  late int? _seats = widget.current.seats;
  late String? _trans = widget.current.transmission;
  late String? _fuel = widget.current.fuelType;
  late DateTime? _from = widget.current.from;
  late DateTime? _to = widget.current.to;
  late final TextEditingController _min = TextEditingController(text: widget.current.minPrice?.toString() ?? '');
  late final TextEditingController _max = TextEditingController(text: widget.current.maxPrice?.toString() ?? '');
  List<Option> _cats = [];
  List<Option> _brands = [];

  @override
  void initState() {
    super.initState();
    _loadOptions();
  }

  Future<void> _loadOptions() async {
    try {
      final cats = await VehicleService.categories();
      final brands = await VehicleService.brands();
      if (mounted) setState(() {
            _cats = cats.where((c) => c.name != 'Motorbike').toList();
            _brands = brands;
          });
    } catch (_) {
      // không tải được danh mục thì bảng lọc vẫn dùng được các mục còn lại
    }
  }

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  Widget _title(String t) => Padding(
        padding: const EdgeInsets.only(top: 18, bottom: 8),
        child: Text(t, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink)),
      );

  /// Một hàng nút chọn: bấm nút đang chọn thì bỏ chọn.
  Widget _chips<T>(List<(T, String)> opts, T? value, ValueChanged<T?> onChanged) => Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final o in opts)
            ChoiceChip(label: Text(o.$2), selected: value == o.$1, onSelected: (on) => setState(() => onChanged(on ? o.$1 : null))),
        ],
      );

  Future<void> _pickDates() async {
    final now = DateTime.now();
    final r = await showDateRangePicker(
      context: context,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: now.add(const Duration(days: 365)),
      initialDateRange: _from != null && _to != null ? DateTimeRange(start: _from!, end: _to!) : null,
      helpText: 'Select pickup and return dates',
    );
    if (r != null) setState(() {
          _from = r.start;
          _to = r.end;
        });
  }

  String _d(DateTime d) => '${d.day}/${d.month}/${d.year}';

  CatalogFilter _build() => CatalogFilter(
        q: widget.current.q,
        sort: widget.current.sort,
        category: _category,
        brand: _brand,
        seats: _seats,
        transmission: _trans,
        fuelType: _fuel,
        minPrice: int.tryParse(_min.text.trim()),
        maxPrice: int.tryParse(_max.text.trim()),
        from: _from,
        to: _to,
      );

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.85,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        builder: (_, scroll) => Column(
          children: [
            const SizedBox(height: 10),
            Container(width: 40, height: 4, decoration: BoxDecoration(color: AppColors.line, borderRadius: BorderRadius.circular(4))),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 12, 0),
              child: Row(children: [
                const Expanded(child: Text('Filters', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.ink))),
                TextButton(
                  onPressed: () => Navigator.pop(context, CatalogFilter(q: widget.current.q, sort: widget.current.sort)),
                  child: const Text('Clear'),
                ),
              ]),
            ),
            Expanded(
              child: ListView(
                controller: scroll,
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                children: [
                  _title('Category'),
                  _chips<String>([for (final c in _cats) (c.name, c.name)], _category, (v) => _category = v),
                  _title('Brand'),
                  DropdownButtonFormField<String>(
                    value: _brands.any((b) => b.name == _brand) ? _brand : null,
                    isExpanded: true,
                    hint: const Text('All'),
                    items: [for (final b in _brands) DropdownMenuItem(value: b.name, child: Text(b.name))],
                    onChanged: (v) => setState(() => _brand = v),
                    decoration: const InputDecoration(isDense: true, border: OutlineInputBorder()),
                  ),
                  _title('Rental price / day (VND)'),
                  Row(children: [
                    Expanded(child: TextField(controller: _min, keyboardType: TextInputType.number, decoration: const InputDecoration(hintText: 'From', isDense: true, border: OutlineInputBorder()))),
                    const Padding(padding: EdgeInsets.symmetric(horizontal: 8), child: Text('–')),
                    Expanded(child: TextField(controller: _max, keyboardType: TextInputType.number, decoration: const InputDecoration(hintText: 'To', isDense: true, border: OutlineInputBorder()))),
                  ]),
                  _title('Seats'),
                  _chips<int>([for (final n in [2, 4, 5, 7, 16]) (n, '${n} seats')], _seats, (v) => _seats = v),
                  _title('Transmission'),
                  _chips<String>([for (final e in transmissionNames.entries) (e.key, e.value)], _trans, (v) => _trans = v),
                  _title('Fuel'),
                  _chips<String>([for (final e in fuelNames.entries) (e.key, e.value)], _fuel, (v) => _fuel = v),
                  _title('Rental dates (only available vehicles are shown)'),
                  OutlinedButton.icon(
                    onPressed: _pickDates,
                    icon: const Icon(Icons.date_range),
                    label: Text(_from != null && _to != null ? '${_d(_from!)} → ${_d(_to!)}' : 'Select pickup and return dates'),
                  ),
                  if (_from != null)
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton(onPressed: () => setState(() => _from = _to = null), child: const Text('Clear dates')),
                    ),
                ],
              ),
            ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                child: SizedBox(
                  width: double.infinity,
                  child: FilledButton(onPressed: () => Navigator.pop(context, _build()), child: const Text('Apply')),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
