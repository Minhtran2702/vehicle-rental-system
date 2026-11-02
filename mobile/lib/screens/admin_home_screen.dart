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
        title: const Text('Quản trị'),
        actions: [
          IconButton(
            tooltip: 'Đăng xuất',
            icon: const Icon(Icons.logout),
            onPressed: () async { await context.read<AuthProvider>().logout(); if (context.mounted) context.go('/'); },
          ),
        ],
      ),
      body: ListView(
        children: [
          const ListTile(leading: Icon(Icons.bar_chart), title: Text('Thống kê'), subtitle: Text('Đang phát triển')),
          const ListTile(leading: Icon(Icons.people), title: Text('Người dùng'), subtitle: Text('Đang phát triển')),
          const ListTile(leading: Icon(Icons.directions_car), title: Text('Xe'), subtitle: Text('Đang phát triển')),
          ListTile(
            leading: const Icon(Icons.receipt_long),
            title: const Text('Đơn đặt xe'),
            subtitle: const Text('Xem mọi đơn, đổi trạng thái, huỷ và hoàn tiền'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/bookings'),
          ),
          ListTile(
            leading: const Icon(Icons.local_offer_outlined),
            title: const Text('Mã giảm giá'),
            subtitle: const Text('Thêm, sửa, bật / tắt coupon'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/coupons'),
          ),
          ListTile(
            leading: const Icon(Icons.history),
            title: const Text('Nhật ký audit'),
            subtitle: const Text('Các thao tác nhạy cảm trong hệ thống'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/admin/audit'),
          ),
        ],
      ),
    );
  }
}