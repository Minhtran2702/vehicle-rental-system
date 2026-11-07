import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import '../vehicle/favorite_store.dart';

/// Nút trái tim thêm / bỏ yêu thích. `plain` = không nền tròn (dùng trên thanh tiêu đề).
class HeartButton extends StatefulWidget {
  final String vehicleId;
  final bool plain;
  final ValueChanged<bool>? onChanged; // true = vừa thả tim, false = vừa bỏ tim
  const HeartButton({super.key, required this.vehicleId, this.plain = false, this.onChanged});

  @override
  State<HeartButton> createState() => _HeartButtonState();
}

class _HeartButtonState extends State<HeartButton> {
  @override
  void initState() {
    super.initState();
    // tải danh sách sau khi dựng xong khung hình đầu để không đổi trạng thái giữa lúc đang dựng
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) FavoriteStore.ensureLoaded(context.read<AuthProvider>().user?.id);
    });
  }

  Future<void> _tap() async {
    try {
      final was = FavoriteStore.ids.value.contains(widget.vehicleId);
      await FavoriteStore.toggle(widget.vehicleId);
      widget.onChanged?.call(!was);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
    }
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Set<String>>(
      valueListenable: FavoriteStore.ids,
      builder: (_, set, __) {
        final on = set.contains(widget.vehicleId);
        final icon = Icon(on ? Icons.favorite : Icons.favorite_border, size: 22, color: on ? Colors.red : Colors.grey.shade700);
        if (widget.plain) {
          return IconButton(tooltip: on ? 'Remove from favorites' : 'Add to favorites', icon: icon, onPressed: _tap);
        }
        return Material(
          color: Colors.white,
          shape: const CircleBorder(),
          elevation: 1,
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: _tap,
            child: Padding(padding: const EdgeInsets.all(7), child: icon),
          ),
        );
      },
    );
  }
}
