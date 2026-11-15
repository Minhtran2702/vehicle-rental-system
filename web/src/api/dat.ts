import { api } from './client'
import type { ApiResponse } from '../types'

// API đặt xe của Đạt (CV50, 54, 58). Chỉ có bản thật, chưa có mock.

export interface Quote {
  vehicleId: string; vehicleName: string; imageUrl: string | null
  pricePerDay: number; totalDays: number; subtotal: number
  couponCode: string | null; discount: number; tax: number; totalAmount: number; securityDeposit: number
  couponNote?: string | null // lý do mã giảm giá không dùng được (mã sai chỉ không giảm giá, vẫn đặt được)
}
export interface Availability { available: boolean; reason: string | null; busy: { from: string; to: string }[] }
export interface BookingHistory { status: string; note: string | null; at: string }
export interface Booking {
  id: string; vehicleId: string; vehicleName: string; imageUrl: string | null
  customerId: string; customerName: string | null; customerPhone: string | null; ownerName: string | null; ownerPhone: string | null
  pickupDatetime: string; returnDatetime: string; pickupLocation: string; returnLocation: string
  totalDays: number; subtotal: number; discount: number; tax: number; totalAmount: number; securityDeposit: number | null
  couponCode: string | null; status: string; createdAt: string; history: BookingHistory[]
}
export interface BookingInput {
  vehicleId: string; pickupDatetime: string; returnDatetime: string
  pickupLocation?: string; returnLocation?: string; couponCode?: string
}

export const statusLabel: Record<string, string> = {
  AWAITING_PAYMENT: 'Awaiting payment', PENDING: 'Awaiting owner approval', CONFIRMED: 'Confirmed (paid)', REJECTED: 'Rejected',
  IN_PROGRESS: 'In progress', COMPLETED: 'Completed', CANCELLED: 'Cancelled',
}

/** Ô chọn giờ của trình duyệt trả "2026-12-01T09:00", backend cần thêm giây. */
export const toIso = (v: string) => (v.length === 16 ? `${v}:00` : v)

export async function checkAvailability(vehicleId: string, from?: string, to?: string): Promise<Availability> {
  const params: Record<string, string> = { vehicleId }
  if (from && to) { params.from = toIso(from); params.to = toIso(to) }
  return (await api.get<ApiResponse<Availability>>('/api/bookings/availability', { params })).data.data
}
export async function getQuote(d: Pick<BookingInput, 'vehicleId' | 'pickupDatetime' | 'returnDatetime' | 'couponCode'>): Promise<Quote> {
  const body = { ...d, pickupDatetime: toIso(d.pickupDatetime), returnDatetime: toIso(d.returnDatetime), couponCode: d.couponCode || null }
  return (await api.post<ApiResponse<Quote>>('/api/bookings/quote', body)).data.data
}
export async function createBooking(d: BookingInput): Promise<Booking> {
  const body = { ...d, pickupDatetime: toIso(d.pickupDatetime), returnDatetime: toIso(d.returnDatetime), couponCode: d.couponCode || null }
  return (await api.post<ApiResponse<Booking>>('/api/bookings', body)).data.data
}
export async function myBookings(): Promise<Booking[]> {
  return (await api.get<ApiResponse<Booking[]>>('/api/bookings/mine')).data.data
}
export async function getBooking(id: string): Promise<Booking> {
  return (await api.get<ApiResponse<Booking>>(`/api/bookings/${id}`)).data.data
}

// ---- CV61: chủ xe duyệt đơn ----
export type BookingAction = 'confirm' | 'reject' | 'start' | 'complete' | 'cancel'
export async function incomingBookings(): Promise<Booking[]> {
  return (await api.get<ApiResponse<Booking[]>>('/api/bookings/incoming')).data.data
}
export async function bookingAction(id: string, action: BookingAction, note?: string): Promise<Booking> {
  return (await api.post<ApiResponse<Booking>>(`/api/bookings/${id}/${action}`, { note: note || null })).data.data
}
/** Nút hiện cho chủ xe theo trạng thái đơn. */
export const ownerActions: Record<string, { action: BookingAction; label: string; danger?: boolean; disabled?: boolean }[]> = {
  // Đơn tự xác nhận khi khách thanh toán xong: chủ xe chỉ giao xe (hoặc huỷ). Đang thuê thì không có nút, đơn tự hoàn thành khi tới giờ trả.
  CONFIRMED: [{ action: 'start', label: 'Hand over the car' }],
}

/** Nút chủ xe: "Hand over the car" bị xám cho tới khi tới giờ nhận xe của đơn. */
export function ownerActionsFor(b: { status: string; pickupDatetime: string }) {
  const list = ownerActions[b.status] ?? []
  const started = new Date(b.pickupDatetime).getTime() <= Date.now()
  return list.map((a) => (a.action === 'start' && !started ? { ...a, disabled: true } : a))
}

// ---- CV63: thanh toán ----
export interface PayMethod { id: number; code: string; name: string }
export interface Payment {
  id: string; bookingId: string; vehicleName: string | null; methodCode: string | null; methodName: string | null
  amount: number; refundAmount: number; refundedAt: string | null; commission: number; couponCover: number; ownerPayout: number; status: string; transactionRef: string | null
  paidAt: string | null; createdAt: string
}
export interface Earnings { totalPaid: number; totalCommission: number; totalCouponCover: number; totalPayout: number; paymentCount: number; payments: Payment[] }
export async function listPayMethods(): Promise<PayMethod[]> {
  return (await api.get<ApiResponse<PayMethod[]>>('/api/payment-methods')).data.data
}
export async function payBooking(id: string, methodCode: string): Promise<Payment> {
  return (await api.post<ApiResponse<Payment>>(`/api/bookings/${id}/pay`, { methodCode })).data.data
}
export async function bookingPayments(id: string): Promise<Payment[]> {
  return (await api.get<ApiResponse<Payment[]>>(`/api/bookings/${id}/payments`)).data.data
}
export async function getEarnings(): Promise<Earnings> {
  return (await api.get<ApiResponse<Earnings>>('/api/payments/earnings')).data.data
}

// ---- CV68: huỷ đơn và hoàn tiền ----
export interface CancelPreview { paid: boolean; refundPercent: number; paidAmount: number; refundAmount: number; policy: string }
export async function cancelPreview(id: string): Promise<CancelPreview> {
  return (await api.get<ApiResponse<CancelPreview>>(`/api/bookings/${id}/cancel-preview`)).data.data
}
export async function cancelBooking(id: string, note?: string): Promise<Booking> {
  return (await api.post<ApiResponse<Booking>>(`/api/bookings/${id}/cancel`, { note: note || null })).data.data
}

// ---- CV72: biên lai ----
export interface Receipt {
  receiptNo: string; paidAt: string; bookingId: string; vehicleName: string; licensePlate: string
  customerName: string; customerEmail: string; customerPhone: string | null
  ownerName: string; ownerEmail: string | null; ownerPhone: string | null
  pickupDatetime: string; returnDatetime: string; pickupLocation: string; returnLocation: string
  totalDays: number; pricePerDay: number; subtotal: number; discount: number; couponCode: string | null; tax: number
  totalAmount: number; refundAmount: number; securityDeposit: number; methodName: string; status: string
}
export async function getReceipt(id: string): Promise<Receipt> {
  return (await api.get<ApiResponse<Receipt>>(`/api/bookings/${id}/receipt`)).data.data
}

// ---- CV74: admin quản lý đơn và coupon ----
export interface PageData<T> { items: T[]; page: number; size: number; totalItems: number; totalPages: number }
export async function adminBookings(status: string, page: number, q = ''): Promise<PageData<Booking>> {
  const params: Record<string, string | number> = { page, size: 20 }
  if (status) params.status = status
  if (q.trim()) params.q = q.trim()
  return (await api.get<ApiResponse<PageData<Booking>>>('/api/admin/bookings', { params })).data.data
}
export interface Coupon {
  id: number; code: string; description: string | null; discountType: 'PERCENT' | 'FIXED'; discountValue: number; maxDiscount: number | null
  minOrderAmount: number; usageLimit: number; usedCount: number; validFrom: string; validTo: string; active: boolean
}
export type CouponInput = Omit<Coupon, 'id' | 'usedCount' | 'active'>
export async function adminCoupons(): Promise<Coupon[]> { return (await api.get<ApiResponse<Coupon[]>>('/api/admin/coupons')).data.data }
export async function createCoupon(d: CouponInput): Promise<Coupon> { return (await api.post<ApiResponse<Coupon>>('/api/admin/coupons', d)).data.data }
export async function updateCoupon(id: number, d: CouponInput): Promise<Coupon> { return (await api.put<ApiResponse<Coupon>>(`/api/admin/coupons/${id}`, d)).data.data }
export async function setCouponActive(id: number, active: boolean): Promise<Coupon> {
  return (await api.patch<ApiResponse<Coupon>>(`/api/admin/coupons/${id}/active`, { active })).data.data
}
