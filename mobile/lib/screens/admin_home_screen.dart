import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';

/// Khung màn hình Admin (bản rút gọn trên điện thoại). Thêm các mục quản trị vào danh sách bên dưới.
class AdminHomeScreen extends StatelessWidget {
  const AdminHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Admin'),
        actions: [
          IconButton(
            tooltip: 'Sign out',
            icon: const Icon(Icons.logout),
            onPressed: () async { await context.read<AuthProvider>().logout(); if (context.mounted) context.go('/'); },
          ),
        ],
      ),
      body: ListView(
        children: [
          ListTile(
            leading: const Icon(Icons.bar_chart),
            title: const Text('Statistics'),
            subtitle: const Text('Users, vehicles, bookings, revenue'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/stats'),
          ),
          ListTile(
            leading: const Icon(Icons.people),
            title: const Text('Users'),
            subtitle: const Text('Search, lock / unlock accounts'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/users'),
          ),
          ListTile(
            leading: const Icon(Icons.receipt_long),
            title: const Text('Bookings'),
            subtitle: const Text('View all bookings, change status, cancel and refund'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/bookings'),
          ),
          ListTile(
            leading: const Icon(Icons.local_offer_outlined),
            title: const Text('Coupons'),
            subtitle: const Text('Add, edit, enable / disable coupons'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/coupons'),
          ),
        ],
      ),
    );
  }
}