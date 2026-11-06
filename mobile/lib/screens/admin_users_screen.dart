import 'package:flutter/material.dart';

import '../admin/admin_service.dart';
import '../core/theme.dart';

/// Admin: danh sách người dùng, tìm kiếm, lọc theo trạng thái, khoá / mở khoá tài khoản.
class AdminUsersScreen extends StatefulWidget {
  const AdminUsersScreen({super.key});

  @override
  State<AdminUsersScreen> createState() => _AdminUsersScreenState();
}

class _AdminUsersScreenState extends State<AdminUsersScreen> {
  final _q = TextEditingController();
  final List<AdminUser> _items = [];
  String? _status; // null = tất cả, ACTIVE, LOCKED
  int _page = 0, _totalPages = 1, _total = 0;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  Future<void> _reload() async {
    setState(() { _loading = true; _error = null; });
    try {
      final p = await AdminService.users(q: _q.text.trim(), status: _status);
      if (!mounted) return;
      setState(() {
        _items..clear()..addAll(p.items);
        _page = 0;
        _totalPages = p.totalPages;
        _total = p.totalItems;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _more() async {
    if (_loading || _page + 1 >= _totalPages) return;
    setState(() => _loading = true);
    try {
      final p = await AdminService.users(q: _q.text.trim(), status: _status, page: _page + 1);
      if (!mounted) return;
      setState(() { _items.addAll(p.items); _page = p.page; _totalPages = p.totalPages; });
    } catch (_) {
      // giữ danh sách đang có
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggle(AdminUser u) async {
    final lock = !u.locked;
    if (lock) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Khoá tài khoản?'),
          content: Text('${u.email} sẽ không đăng nhập được nữa.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Không')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Khoá')),
          ],
        ),
      );
      if (ok != true) return;
    }
    try {
      final nu = await AdminService.setStatus(u.id, lock);
      if (!mounted) return;
      setState(() {
        final i = _items.indexWhere((x) => x.id == nu.id);
        if (i >= 0) _items[i] = nu;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(lock ? 'Đã khoá tài khoản' : 'Đã mở khoá tài khoản')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
    }
  }

  Widget _chip(String label, String? value) => ChoiceChip(
        label: Text(label),
        selected: _status == value,
        onSelected: (_) { setState(() => _status = value); _reload(); },
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Người dùng')),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: TextField(
            controller: _q,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _reload(),
            decoration: InputDecoration(
              hintText: 'Tên, email, số điện thoại…',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: IconButton(icon: const Icon(Icons.close), onPressed: () { _q.clear(); _reload(); }),
              filled: true,
              fillColor: Colors.white,
              isDense: true,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: AppColors.line)),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(children: [
            _chip('Tất cả', null), const SizedBox(width: 8), _chip('Hoạt động', 'ACTIVE'), const SizedBox(width: 8), _chip('Bị khoá', 'LOCKED'),
            const Spacer(),
            Text('$_total người', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ]),
        ),
        Expanded(child: _list()),
      ]),
    );
  }

  Widget _list() {
    if (_error != null && _items.isEmpty) {
      return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Text(_error!, style: const TextStyle(color: AppColors.danger)),
        const SizedBox(height: 12),
        OutlinedButton(onPressed: _reload, child: const Text('Thử lại')),
      ]));
    }
    if (_items.isEmpty) {
      return _loading ? const Center(child: CircularProgressIndicator()) : const Center(child: Text('Không có người dùng nào.', style: TextStyle(color: AppColors.muted)));
    }
    return RefreshIndicator(
      onRefresh: _reload,
      child: ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(),
        itemCount: _items.length + (_page + 1 < _totalPages ? 1 : 0),
        separatorBuilder: (_, __) => const Divider(height: 1),
        itemBuilder: (_, i) {
          if (i >= _items.length) {
            _more();
            return const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()));
          }
          final u = _items[i];
          return ListTile(
            leading: CircleAvatar(backgroundColor: AppColors.brandSoft, child: Text(u.fullName.isEmpty ? '?' : u.fullName[0].toUpperCase())),
            title: Text(u.fullName, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('${u.email}${u.isAdmin ? ' · Admin' : ''}${u.locked ? ' · Bị khoá' : ''}'),
            trailing: u.isAdmin
                ? null
                : TextButton(
                    onPressed: () => _toggle(u),
                    child: Text(u.locked ? 'Mở khoá' : 'Khoá', style: TextStyle(color: u.locked ? AppColors.brand : AppColors.danger)),
                  ),
          );
        },
      ),
    );
  }
}
