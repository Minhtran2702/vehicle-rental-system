import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/theme.dart';
import '../vehicle/catalog_models.dart';
import '../vehicle/favorite_store.dart';
import '../widgets/car_card.dart';

/// Xe yêu thích: các xe đã thả tim. Bỏ tim thì thẻ mất khỏi danh sách ngay; kéo xuống để tải lại.
class FavoritesScreen extends StatefulWidget {
  const FavoritesScreen({super.key});

  @override
  State<FavoritesScreen> createState() => _FavoritesScreenState();
}

class _FavoritesScreenState extends State<FavoritesScreen> {
  List<CatalogCard>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await FavoriteStore.list();
      if (mounted) setState(() { _items = list; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Favorite cars')),
      body: _body(),
    );
  }

  Widget _body() {
    if (_error != null && _items == null) {
      return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Text(_error!, style: const TextStyle(color: AppColors.danger)),
        const SizedBox(height: 12),
        OutlinedButton(onPressed: _load, child: const Text('Try again')),
      ]));
    }
    final items = _items;
    if (items == null) return const Center(child: CircularProgressIndicator());
    if (items.isEmpty) {
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView(physics: const AlwaysScrollableScrollPhysics(), children: const [
          SizedBox(height: 120),
          Icon(Icons.favorite_border, size: 56, color: AppColors.muted),
          SizedBox(height: 12),
          Center(child: Text('You have not favorited any cars yet.', style: TextStyle(color: AppColors.muted))),
        ]),
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        itemCount: items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 16),
        itemBuilder: (_, i) {
          final v = items[i];
          return CarCard(
            v: v,
            onTap: () => context.push('/vehicles/${v.id}'),
            onFavoriteChanged: (on) {
              if (!on) setState(() => _items = items.where((x) => x.id != v.id).toList());
            },
          );
        },
      ),
    );
  }
}
