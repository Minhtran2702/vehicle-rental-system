/// Dữ liệu đơn đặt xe, thanh toán (khớp API của Back-end: /api/bookings, /api/payments).
int _int(dynamic v) => v == null ? 0 : (v as num).round();
double _days(dynamic v) => v == null ? 0 : (v as num).toDouble();
/// "1" thay vì "1.0", "1.5" giữ nguyên.
String daysText(double d) => d == d.roundToDouble() ? d.toInt().toString() : d.toString();

class BookingHistory {
  final String status;
  final String? note;
  final String at;
  const BookingHistory({required this.status, this.note, required this.at});

  factory BookingHistory.fromJson(Map<String, dynamic> j) =>
      BookingHistory(status: j['status'], note: j['note'], at: j['at']);
}

class Booking {
  final String id, vehicleId, vehicleName, customerId, pickupDatetime, returnDatetime, pickupLocation, returnLocation, status;
  final String? imageUrl, couponCode, customerName, ownerName, customerPhone, ownerPhone, createdAt;
  final int subtotal, discount, tax, totalAmount;
  final double totalDays; // có thể là 0.5, 1, 1.5...
  final int? securityDeposit;
  final List<BookingHistory> history;

  const Booking({
    required this.id, required this.vehicleId, required this.vehicleName, required this.customerId,
    required this.pickupDatetime, required this.returnDatetime, required this.pickupLocation, required this.returnLocation,
    required this.status, this.imageUrl, this.couponCode, this.customerName, this.ownerName, this.customerPhone, this.ownerPhone, this.createdAt,
    required this.totalDays, required this.subtotal, required this.discount, required this.tax, required this.totalAmount,
    this.securityDeposit, required this.history,
  });

  factory Booking.fromJson(Map<String, dynamic> j) => Booking(
        id: j['id'],
        vehicleId: j['vehicleId'],
        vehicleName: j['vehicleName'] ?? '',
        customerId: j['customerId'],
        pickupDatetime: j['pickupDatetime'],
        returnDatetime: j['returnDatetime'],
        pickupLocation: j['pickupLocation'] ?? '',
        returnLocation: j['returnLocation'] ?? '',
        status: j['status'],
        imageUrl: j['imageUrl'],
        couponCode: j['couponCode'],
        customerName: j['customerName'],
        ownerName: j['ownerName'],
        customerPhone: j['customerPhone'],
        ownerPhone: j['ownerPhone'],
        createdAt: j['createdAt'],
        totalDays: _days(j['totalDays']),
        subtotal: _int(j['subtotal']),
        discount: _int(j['discount']),
        tax: _int(j['tax']),
        totalAmount: _int(j['totalAmount']),
        securityDeposit: j['securityDeposit'] == null ? null : _int(j['securityDeposit']),
        history: ((j['history'] ?? []) as List).map((e) => BookingHistory.fromJson(e)).toList(),
      );
}

class PayMethod {
  final String code, name;
  const PayMethod({required this.code, required this.name});
  factory PayMethod.fromJson(Map<String, dynamic> j) => PayMethod(code: j['code'], name: j['name']);
}

class Payment {
  final String id, status;
  final String? methodName, transactionRef;
  final int amount, refundAmount;
  const Payment({required this.id, required this.status, this.methodName, this.transactionRef, required this.amount, required this.refundAmount});
  factory Payment.fromJson(Map<String, dynamic> j) => Payment(
        id: j['id'],
        status: j['status'],
        methodName: j['methodName'],
        transactionRef: j['transactionRef'],
        amount: _int(j['amount']),
        refundAmount: _int(j['refundAmount']),
      );
}

class CancelPreview {
  final bool paid;
  final int refundAmount;
  final String policy;
  const CancelPreview({required this.paid, required this.refundAmount, required this.policy});
  factory CancelPreview.fromJson(Map<String, dynamic> j) =>
      CancelPreview(paid: j['paid'] == true, refundAmount: _int(j['refundAmount']), policy: j['policy'] ?? '');
}

const bookingStatusLabel = <String, String>{
  'AWAITING_PAYMENT': 'Awaiting payment',
  'PENDING': 'Awaiting owner approval',
  'CONFIRMED': 'Confirmed (paid)',
  'REJECTED': 'Rejected',
  'IN_PROGRESS': 'In progress',
  'COMPLETED': 'Completed',
  'CANCELLED': 'Cancelled',
};

/// "2026-12-01T09:00:00" -> "01/12/2026 09:00"
String fmtTime(String iso) {
  if (iso.length < 16) return iso;
  return '${iso.substring(8, 10)}/${iso.substring(5, 7)}/${iso.substring(0, 4)} ${iso.substring(11, 16)}';
}

/// Báo giá trước khi đặt (POST /api/bookings/quote).
class Quote {
  final String vehicleName;
  final int pricePerDay, subtotal, discount, tax, totalAmount, securityDeposit;
  final double totalDays;
  final String? couponCode;
  final String? couponNote; // lý do mã giảm giá không dùng được (mã sai chỉ không giảm giá, vẫn đặt được)
  const Quote({required this.vehicleName, required this.pricePerDay, required this.totalDays, required this.subtotal,
      required this.discount, required this.tax, required this.totalAmount, required this.securityDeposit, this.couponCode, this.couponNote});
  factory Quote.fromJson(Map<String, dynamic> j) => Quote(
        vehicleName: j['vehicleName'] ?? '',
        pricePerDay: _int(j['pricePerDay']),
        totalDays: _days(j['totalDays']),
        subtotal: _int(j['subtotal']),
        discount: _int(j['discount']),
        tax: _int(j['tax']),
        totalAmount: _int(j['totalAmount']),
        securityDeposit: _int(j['securityDeposit']),
        couponCode: j['couponCode'],
        couponNote: j['couponNote'],
      );
}

/// Xe có trống trong khoảng giờ đã chọn không (GET /api/bookings/availability).
class Availability {
  final bool available;
  final String? reason;
  final List<BusyPeriod> busy; // các khoảng xe đã có người đặt
  const Availability({required this.available, this.reason, this.busy = const []});
  factory Availability.fromJson(Map<String, dynamic> j) => Availability(
        available: j['available'] == true,
        reason: j['reason'],
        busy: ((j['busy'] as List?) ?? [])
            .map((e) => BusyPeriod(DateTime.parse((e as Map<String, dynamic>)['from'] as String), DateTime.parse(e['to'] as String)))
            .toList(),
      );
}

/// Một khoảng giờ xe đã bị giữ bởi đơn khác.
class BusyPeriod {
  final DateTime from;
  final DateTime to;
  const BusyPeriod(this.from, this.to);

  /// Đơn phủ kín cả ngày [day 00:00, day+1 00:00) thì ngày đó không còn chọn được.
  bool coversDay(DateTime day) {
    final d0 = DateTime(day.year, day.month, day.day);
    final d1 = d0.add(const Duration(days: 1));
    return !from.isAfter(d0) && !to.isBefore(d1);
  }
}
