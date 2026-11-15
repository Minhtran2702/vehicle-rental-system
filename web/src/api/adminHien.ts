import { api } from './client'
import type { ApiResponse } from '../types'

// CV63: thống kê tổng quan và quản lý người dùng (chỉ admin)

export interface Month { month: string; bookings: number; revenue: number }
export interface TopVehicle { id: string; name: string; bookings: number; rating?: number; reviews?: number }
export interface Stats {
  totalUsers: number; customers: number; lockedUsers: number; totalVehicles: number; activeVehicles: number
  totalBookings: number; bookingsByStatus: Record<string, number>; revenue: number; commission: number
  monthly: Month[]; topVehicles: TopVehicle[]
}
export interface UserRow {
  id: string; fullName: string; email: string; phone: string | null; role: string; status: string; emailVerified: boolean; createdAt: string
}
export interface UserPage { items: UserRow[]; page: number; size: number; totalItems: number; totalPages: number }

export async function getStats(): Promise<Stats> {
  return (await api.get<ApiResponse<Stats>>('/api/admin/stats')).data.data
}
export async function listUsers(p: { q?: string; role?: string; status?: string; page: number }): Promise<UserPage> {
  const params: Record<string, string | number> = { page: p.page, size: 15 }
  if (p.q) params.q = p.q
  if (p.role) params.role = p.role
  if (p.status) params.status = p.status
  return (await api.get<ApiResponse<UserPage>>('/api/admin/users', { params })).data.data
}
export async function setUserStatus(id: string, status: 'ACTIVE' | 'LOCKED', reason?: string): Promise<UserRow> {
  return (await api.put<ApiResponse<UserRow>>(`/api/admin/users/${id}/status`, { status, reason })).data.data
}

// ---- Admin: đánh giá, xe, thông báo hệ thống, cài đặt ----
export interface PageOf<T> { items: T[]; page: number; size: number; totalItems: number; totalPages: number }
export interface AdminReview {
  id: string; vehicleId: string; vehicleName: string; customerName: string; rating: number; comment: string | null; createdAt: string; hidden: boolean
}
export async function listAdminReviews(p: { q?: string; rating?: number; hidden?: string; page: number }): Promise<PageOf<AdminReview>> {
  const params: Record<string, string | number> = { page: p.page, size: 15 }
  if (p.q) params.q = p.q
  if (p.rating) params.rating = p.rating
  if (p.hidden) params.hidden = p.hidden
  return (await api.get<ApiResponse<PageOf<AdminReview>>>('/api/admin/reviews', { params })).data.data
}
export async function setReviewHidden(id: string, hidden: boolean): Promise<AdminReview> {
  return (await api.put<ApiResponse<AdminReview>>(`/api/admin/reviews/${id}/hidden`, { hidden })).data.data
}

export interface AdminVehicle {
  id: string; name: string; licensePlate: string; ownerName: string | null; pricePerDay: number; status: string
  averageRating: number; totalReviews: number; imageUrl: string | null; createdAt: string; rentalState: 'RENTED' | 'BOOKED' | 'FREE'
}
export async function listAdminVehicles(p: { q?: string; status?: string; sort?: string; stars?: string; size?: number; page: number }): Promise<PageOf<AdminVehicle>> {
  const params: Record<string, string | number> = { page: p.page, size: p.size ?? 12 }
  if (p.q) params.q = p.q
  if (p.status) params.status = p.status
  if (p.sort) params.sort = p.sort
  if (p.stars) params.stars = p.stars
  return (await api.get<ApiResponse<PageOf<AdminVehicle>>>('/api/admin/vehicles', { params })).data.data
}
export async function setVehicleStatus(id: string, status: 'ACTIVE' | 'HIDDEN', reason?: string): Promise<AdminVehicle> {
  return (await api.put<ApiResponse<AdminVehicle>>(`/api/admin/vehicles/${id}/status`, { status, reason })).data.data
}

export interface Broadcast { title: string; message: string; sentAt: string; recipients: number }
export async function sendBroadcast(title: string, message: string): Promise<Broadcast> {
  return (await api.post<ApiResponse<Broadcast>>('/api/admin/notifications', { title, message })).data.data
}
export async function broadcastHistory(): Promise<Broadcast[]> {
  return (await api.get<ApiResponse<Broadcast[]>>('/api/admin/notifications')).data.data
}

export interface OwnedVehicle { id: string; name: string; licensePlate: string; status: string }
export interface UserDetail extends UserRow {
  avatarUrl: string | null; dateOfBirth: string | null; gender: string | null; bio: string | null
  idCardNumber: string | null; driverLicenseNumber: string | null
  rentedBookings: number; ownerBookings: number; reviewsWritten: number; vehicles: OwnedVehicle[]; lockReason: string | null
}
export async function getUserDetail(id: string): Promise<UserDetail> {
  return (await api.get<ApiResponse<UserDetail>>(`/api/admin/users/${id}`)).data.data
}

// Báo cáo xe vi phạm
export interface VehicleReportRow {
  id: string; vehicleId: string; vehicleName: string; vehicleStatus: string | null; ownerName: string | null
  reporterName: string | null; reporterEmail: string | null; reason: string; description: string | null
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED'; adminNote: string | null; createdAt: string; handledAt: string | null
}
export const REPORT_REASONS: Record<string, string> = {
  FAKE_INFO: 'Information / photos do not match reality', SCAM: 'Signs of fraud', UNSAFE: 'Unsafe vehicle',
  WRONG_PRICE: 'Price differs from the listing', OTHER: 'Other reason',
}
export async function reportVehicle(vehicleId: string, reason: string, description: string): Promise<void> {
  await api.post(`/api/vehicles/${vehicleId}/reports`, { reason, description })
}
export async function listReports(p: { status?: string; page: number }): Promise<PageOf<VehicleReportRow>> {
  const params: Record<string, string | number> = { page: p.page, size: 10 }
  if (p.status) params.status = p.status
  return (await api.get<ApiResponse<PageOf<VehicleReportRow>>>('/api/admin/reports', { params })).data.data
}
export async function handleReport(id: string, action: 'HIDE_VEHICLE' | 'RESOLVE' | 'DISMISS', note: string): Promise<VehicleReportRow> {
  return (await api.put<ApiResponse<VehicleReportRow>>(`/api/admin/reports/${id}`, { action, note })).data.data
}

export interface Period { revenue: number; commission: number; requests: number; accepted: number; rejected: number; cancelled: number; completed: number; newUsers: number; newVehicles: number }
export interface VehicleRef { id: string; name: string; owner: string; rating: number; reviews: number }
export interface Attention { openReports: number; pendingBookings: number; stalePendingBookings: number; overdueRentals: number; lowRatedCount: number; idleCount: number; lowRated: VehicleRef[]; idle: VehicleRef[] }
export interface CategoryRow { name: string; bookings: number; revenue: number }
export interface OwnerRow { id: string; name: string; vehicles: number; trips: number; revenue: number }
export interface Insights { current: Period; previous: Period; utilization: number; activeFleet: number; attention: Attention; categories: CategoryRow[]; topOwners: OwnerRow[] }

export async function getInsights(): Promise<Insights> {
  return (await api.get<ApiResponse<Insights>>('/api/admin/stats/insights')).data.data
}

export interface BookedVehicle { vehicleId: string; name: string; plate: string; owner: string; bookings: number; revenue: number }
export interface Point { label: string; bookings: number }
export interface OwnerBooked { owner: string; vehicles: number; bookings: number; revenue: number; rating: number | null; commission: number; couponCost: number }
export interface CategoryShare { name: string; bookings: number }
export interface Needs { openReports: number; overdueReturns: number; awaitingPayment: number; lowRated: number }
export interface TopBooked {
  period: string; totalBookings: number; prevBookings: number; revenue: number; prevRevenue: number; commission: number; couponCost: number
  cancelled: number; newUsers: number; series: Point[]; vehicles: BookedVehicle[]; owners: OwnerBooked[]; categories: CategoryShare[]; needs: Needs
}
export async function getTopBooked(period: 'day' | 'week' | 'month'): Promise<TopBooked> {
  return (await api.get<ApiResponse<TopBooked>>('/api/admin/stats/top-booked', { params: { period } })).data.data
}
export async function getRatingSummary(): Promise<Record<string, number>> {
  return (await api.get<ApiResponse<Record<string, number>>>('/api/admin/vehicles/rating-summary')).data.data
}
