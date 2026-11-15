import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'auth/auth_provider.dart';
import 'booking/notification_service.dart';
import 'screens/account_screen.dart';
import 'screens/admin_bookings_screen.dart';
import 'screens/admin_coupons_screen.dart';
import 'screens/admin_home_screen.dart';
import 'screens/home_screen.dart';
import 'screens/booking_detail_screen.dart';
import 'screens/favorites_screen.dart';
import 'screens/admin_stats_screen.dart';
import 'screens/admin_users_screen.dart';
import 'screens/booking_new_screen.dart';
import 'screens/bookings_screen.dart';
import 'screens/change_password_screen.dart';
import 'screens/forgot_password_screen.dart';
import 'screens/login_screen.dart';
import 'screens/maintenance_screen.dart';
import 'screens/my_vehicles_screen.dart';
import 'screens/notifications_screen.dart';
import 'screens/owner_bookings_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/register_screen.dart';
import 'screens/reviews_screen.dart';
import 'screens/vehicle_detail_screen.dart';
import 'screens/vehicle_form_screen.dart';
import 'screens/vehicle_public_screen.dart';
import 'screens/vehicles_screen.dart';
import 'vehicle/catalog_models.dart';

/// Cấu trúc: Khách (xem được không cần đăng nhập) → Người dùng (cần đăng nhập) → Admin (cần vai trò ADMIN).
/// Thêm màn hình mới: import màn hình rồi thêm 1 GoRoute vào đúng nhóm bên dưới.
/// Tab ở thanh dưới: thay ComingSoon(...) bằng màn hình thật khi làm xong.
GoRouter buildRouter(AuthProvider auth) {
  return GoRouter(
    initialLocation: '/',
    refreshListenable: auth,
    redirect: (context, state) {
      if (auth.loading) return null;
      final loc = state.matchedLocation;
      if (auth.kickedOut && !auth.isLoggedIn && loc != '/login' && loc != '/register' && loc != '/forgot-password') return '/login';
      final needLogin = loc.startsWith('/bookings') || loc.startsWith('/my-vehicles') || loc.startsWith('/me/');
      if (needLogin && !auth.isLoggedIn) return '/login';
      if (loc.startsWith('/admin') && !auth.isAdmin) return auth.isLoggedIn ? '/' : '/login';
      return null;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      // --- Màn hình Khách (không bọc thanh dưới): thêm ở đây ---
      GoRoute(path: '/register', builder: (_, __) => const RegisterScreen()),
      GoRoute(path: '/forgot-password', builder: (_, __) => const ForgotPasswordScreen()),
      // --- Màn hình Người dùng (cần đăng nhập, không bọc thanh dưới) ---
      GoRoute(path: '/vehicles/:id', builder: (_, s) => VehiclePublicScreen(vehicleId: s.pathParameters['id']!, openReviews: s.uri.queryParameters['reviews'] == '1')),
      GoRoute(path: '/me/password', builder: (_, __) => const ChangePasswordScreen()),
      GoRoute(path: '/me/profile', builder: (_, __) => const ProfileScreen()),
      GoRoute(path: '/me/notifications', builder: (_, __) => const NotificationsScreen()),
      GoRoute(path: '/me/owner-bookings', builder: (_, __) => const OwnerBookingsScreen()),
      GoRoute(path: '/me/book/:vehicleId', builder: (_, s) => BookingNewScreen(vehicleId: s.pathParameters['vehicleId']!)),
      GoRoute(path: '/me/bookings/:id', builder: (_, s) => BookingDetailScreen(bookingId: s.pathParameters['id']!)),
      GoRoute(path: '/me/favorites', builder: (_, __) => const FavoritesScreen()),
      GoRoute(path: '/me/reviews', builder: (_, __) => const ReviewsScreen()),
      GoRoute(path: '/me/vehicles', builder: (_, __) => const MyVehiclesScreen()),
      GoRoute(path: '/me/vehicles/new', builder: (_, __) => const VehicleFormScreen()),
      GoRoute(path: '/me/vehicles/:id/edit', builder: (_, s) => VehicleFormScreen(vehicleId: s.pathParameters['id'])),
      GoRoute(path: '/me/vehicles/:id', builder: (_, s) => VehicleDetailScreen(vehicleId: s.pathParameters['id']!)),
      GoRoute(path: '/me/vehicles/:id/maintenance', builder: (_, s) => MaintenanceScreen(vehicleId: s.pathParameters['id']!)),

      GoRoute(path: '/admin', builder: (_, __) => const AdminHomeScreen()),
      GoRoute(path: '/admin/stats', builder: (_, __) => const AdminStatsScreen()),
      GoRoute(path: '/admin/users', builder: (_, __) => const AdminUsersScreen()),
      GoRoute(path: '/admin/bookings', builder: (_, __) => const AdminBookingsScreen()),
      GoRoute(path: '/admin/coupons', builder: (_, __) => const AdminCouponsScreen()),
      // --- Màn hình Admin: thêm ở đây ---

      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => _MainShell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/', builder: (_, __) => const HomeScreen())]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: '/vehicles',
              // key theo địa chỉ: bấm "loại xe" ở trang chủ (đổi ?category=...) thì màn hình tìm xe dựng lại với bộ lọc mới
              builder: (_, s) => VehiclesScreen(
                key: ValueKey(s.uri.toString()),
                initial: CatalogFilter(q: s.uri.queryParameters['q'] ?? '', category: s.uri.queryParameters['category']),
              ),
            ),
          ]),
          StatefulShellBranch(routes: [GoRoute(path: '/bookings', builder: (_, __) => const BookingsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/profile', builder: (_, __) => const AccountScreen())]),
        ],
      ),
    ],
  );
}

class _MainShell extends StatefulWidget {
  final StatefulNavigationShell shell;
  const _MainShell({required this.shell});

  @override
  State<_MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<_MainShell> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _refresh();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _refresh());
  }

  void _refresh() {
    if (context.read<AuthProvider>().isLoggedIn) {
      NotificationService.refreshUnread();
    } else {
      NotificationService.unreadRefs.value = {};
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final shell = widget.shell;
    return Scaffold(
      body: shell,
      bottomNavigationBar: ValueListenableBuilder<Set<String>>(
        valueListenable: NotificationService.unreadRefs,
        builder: (_, unread, __) => NavigationBar(
          selectedIndex: shell.currentIndex,
          onDestinationSelected: (i) {
            shell.goBranch(i, initialLocation: i == shell.currentIndex);
            _refresh();
          },
          destinations: [
            const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
            const NavigationDestination(icon: Icon(Icons.search), label: 'Find a car'),
            NavigationDestination(
              icon: Badge(isLabelVisible: unread.isNotEmpty, label: Text('${unread.length}'), child: const Icon(Icons.receipt_long_outlined)),
              selectedIcon: Badge(isLabelVisible: unread.isNotEmpty, label: Text('${unread.length}'), child: const Icon(Icons.receipt_long)),
              label: 'My bookings',
            ),
            const NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Account'),
          ],
        ),
      ),
    );
  }
}
