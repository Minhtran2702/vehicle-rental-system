import 'package:flutter/material.dart';

import '../core/theme.dart';

String _d(DateTime d) => '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

enum BookingView { today, upcoming, all, range }

/// Bộ lọc danh sách đơn: Hôm nay (mặc định), Sắp tới (mọi đơn chưa tới giờ nhận, kể cả rất xa), Tất cả, hoặc khoảng ngày tự chọn.
class BookingFilter {
  final BookingView view;
  final DateTimeRange? range;
  const BookingFilter({this.view = BookingView.today, this.range});

  /// Đơn có hiện theo bộ lọc này không.
  bool matches(String pickupIso, String returnIso) {
    final now = DateTime.now();
    final pickup = DateTime.parse(pickupIso);
    final ret = DateTime.parse(returnIso);
    switch (view) {
      case BookingView.all:
        return true;
      case BookingView.upcoming:
        return pickup.isAfter(now);
      case BookingView.today:
      case BookingView.range:
        final r = range ?? DateTimeRange(start: now, end: now);
        final start = DateTime(r.start.year, r.start.month, r.start.day);
        final end = DateTime(r.end.year, r.end.month, r.end.day, 23, 59, 59);
        return !pickup.isAfter(end) && !ret.isBefore(start);
    }
  }

  /// Lọc rồi xếp theo ngày nhận xe: gần nhất lên trước (riêng "Tất cả" thì mới nhất lên trước).
  List<T> apply<T>(List<T> items, String Function(T) pickup, String Function(T) ret) {
    final out = items.where((b) => matches(pickup(b), ret(b))).toList();
    out.sort((a, b) => DateTime.parse(pickup(a)).compareTo(DateTime.parse(pickup(b))));
    return view == BookingView.all ? out.reversed.toList() : out;
  }

  String get emptyText {
    switch (view) {
      case BookingView.today:
        return 'No bookings today. Tap "Upcoming" or "Pick dates" to see more';
      case BookingView.upcoming:
        return 'No upcoming bookings';
      case BookingView.all:
        return 'No bookings';
      case BookingView.range:
        return 'No bookings in this date range';
    }
  }
}

/// Thanh lọc: Today / Upcoming / All / Pick dates (chọn khoảng ngày).
class BookingFilterBar extends StatelessWidget {
  final BookingFilter filter;
  final ValueChanged<BookingFilter> onChanged;
  const BookingFilterBar({super.key, required this.filter, required this.onChanged});

  Future<void> _pick(BuildContext context) async {
    final now = DateTime.now();
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(now.year - 2),
      lastDate: DateTime(now.year + 3),
      initialDateRange: filter.range,
      helpText: 'Select a date range',
    );
    if (picked != null) onChanged(BookingFilter(view: BookingView.range, range: picked));
  }

  Widget _chip(String label, BookingView v) => ChoiceChip(
        label: Text(label),
        selected: filter.view == v,
        onSelected: (_) => onChanged(BookingFilter(view: v)),
      );

  @override
  Widget build(BuildContext context) {
    final isRange = filter.view == BookingView.range && filter.range != null;
    return Material(
      color: Theme.of(context).scaffoldBackgroundColor,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
        child: Wrap(spacing: 8, runSpacing: 0, crossAxisAlignment: WrapCrossAlignment.center, children: [
          _chip('Today', BookingView.today),
          _chip('Upcoming', BookingView.upcoming),
          _chip('All', BookingView.all),
          ActionChip(
            avatar: Icon(Icons.date_range, size: 16, color: isRange ? AppColors.brand : AppColors.muted),
            label: Text(isRange ? '${_d(filter.range!.start)} - ${_d(filter.range!.end)}' : 'Pick dates'),
            side: isRange ? const BorderSide(color: AppColors.brand) : null,
            onPressed: () => _pick(context),
          ),
        ]),
      ),
    );
  }
}
