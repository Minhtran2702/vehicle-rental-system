import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../booking/booking_models.dart';
import '../booking/notification_service.dart';
import '../core/api_client.dart';
import '../core/theme.dart';

/// Thông báo của tôi: bấm vào thông báo về đơn thì nhảy tới đơn đó.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<AppNoti>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await NotificationService.list();
      if (!mounted) return;
      setState(() { _items = items; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(e));
    }
  }

  void _toast(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));

  Future<void> _open(AppNoti n) async {
    if (!n.read) {
      try { await NotificationService.markRead(n.id); } catch (_) {}
    }
    if (n.refId != null && (n.type == 'BOOKING' || n.type == 'PAYMENT') && mounted) {
      await context.push('/me/bookings/${n.refId}');
    } else if (n.type == 'REVIEW' && mounted) {
      // có đánh giá mới: mở xe được đánh giá (thông báo cũ chưa có xe thì mở trang Đánh giá)
      await context.push(n.refId != null ? '/vehicles/${n.refId}?reviews=1' : '/me/reviews');
    }
    _load();
  }

  Future<void> _readAll() async {
    try { await NotificationService.markAllRead(); await _load(); } catch (e) { _toast(errorMessage(e)); }
  }

  Future<void> _clearRead() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Xoá thông báo đã đọc?'),
        content: const Text('Các thông báo đã đọc sẽ bị xoá hẳn và không khôi phục được. Thông báo chưa đọc vẫn được giữ lại.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Không xoá')),
          TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Xoá', style: TextStyle(color: AppColors.danger))),
        ],
      ),
    );
    if (ok != true) return;
    try { await NotificationService.deleteRead(); await _load(); } catch (e) { _toast(errorMessage(e)); }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Thông báo'),
        actions: [
          PopupMenuButton<String>(
            onSelected: (v) => v == 'all' ? _readAll() : _clearRead(),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'all', child: Text('Đánh dấu tất cả đã đọc')),
              PopupMenuItem(value: 'clear', child: Text('Xoá thông báo đã đọc')),
            ],
          ),
        ],
      ),
      body: _body(),
    );
  }

  Widget _body() {
    if (_error != null) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(_error!, style: const TextStyle(color: AppColors.danger), textAlign: TextAlign.center),
          TextButton(onPressed: () { setState(() => _error = null); _load(); }, child: const Text('Thử lại')),
        ]),
      );
    }
    if (_items == null) return const Center(child: CircularProgressIndicator());
    if (_items!.isEmpty) return const Center(child: Text('Bạn chưa có thông báo nào', style: TextStyle(color: AppColors.muted)));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _items!.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) {
          final n = _items![i];
          return InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: () => _open(n),
            child: Ink(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: n.read ? Colors.white : AppColors.brassSoft,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: n.read ? AppColors.line : AppColors.brass),
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text(n.title, style: TextStyle(fontWeight: n.read ? FontWeight.w500 : FontWeight.w800))),
                  Text(fmtTime(n.createdAt), style: const TextStyle(color: AppColors.muted, fontSize: 11)),
                ]),
                const SizedBox(height: 4),
                Text(n.message, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
              ]),
            ),
          );
        },
      ),
    );
  }
}
