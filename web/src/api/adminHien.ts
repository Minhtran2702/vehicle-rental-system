import { api } from './client'
import type { ApiResponse } from '../types'

// CV63: thống kê tổng quan và quản lý người dùng (chỉ admin)

export interface Month { month: string; bookings: number; revenue: number }
export interface TopVehicle { id: string; name: string; bookings: number }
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
export async function setUserStatus(id: string, status: 'ACTIVE' | 'LOCKED'): Promise<UserRow> {
  return (await api.put<ApiResponse<UserRow>>(`/api/admin/users/${id}/status`, { status })).data.data
}
