import { api } from './client'
import type { ApiResponse } from '../types'

// API tìm xe, xem chi tiết xe công khai (CV55). Chỉ có bản thật, chưa có mock.

export interface VehicleCard {
  id: string; name: string; brand: string; category: string; seats: number
  transmission: string; fuelType: string; pricePerDay: number
  imageUrl: string | null; rating: number; reviewCount: number; location?: string | null
  availability?: 'AVAILABLE' | 'RENTED'; freeFrom?: string | null
}
export interface Paged<T> { items: T[]; page: number; size: number; totalItems: number; totalPages: number }
export interface VehicleImage { id: number; imageUrl: string; primaryImage: boolean; displayOrder: number }
export interface VehicleDetail {
  id: string; name: string; brandId: number; brand: string; categoryId: number; category: string; model: string; licensePlate?: string
  color: string | null; transmission: string; fuelType: string; seats: number; year: number; mileage: number
  pricePerDay: number; securityDeposit: number; description: string | null; status: string
  rating: number; reviewCount: number; images: VehicleImage[]; features: string[]
  location: { latitude: number; longitude: number; address?: string | null; lastUpdated: string } | null
  owner: { id: string; name: string; avatarUrl: string | null } | null
}
export interface VehicleReview { id: string; customerName: string; rating: number; comment: string | null; createdAt: string }
export interface VehicleReviews { averageRating: number; totalReviews: number; reviews: VehicleReview[] }

export interface VehicleQuery {
  q?: string; location?: string; category?: string; brand?: string; minPrice?: string; maxPrice?: string; seats?: string
  transmission?: string; fuelType?: string; from?: string; to?: string; sort?: string; page?: number; size?: number
}

export const transmissionLabel: Record<string, string> = { AUTO: 'Automatic', MANUAL: 'Manual' }
export const fuelLabel: Record<string, string> = { GASOLINE: 'Gasoline', DIESEL: 'Diesel', ELECTRIC: 'Electric', HYBRID: 'Hybrid' }

export async function searchVehicles(q: VehicleQuery): Promise<Paged<VehicleCard>> {
  const params: Record<string, string | number> = {}
  Object.entries(q).forEach(([k, v]) => { if (v !== undefined && v !== '') params[k] = v as string | number })
  return (await api.get<ApiResponse<Paged<VehicleCard>>>('/api/vehicles', { params })).data.data
}
export async function getVehicle(id: string): Promise<VehicleDetail> {
  return (await api.get<ApiResponse<VehicleDetail>>(`/api/vehicles/${id}`)).data.data
}
export async function getVehicleReviews(id: string): Promise<VehicleReviews> {
  return (await api.get<ApiResponse<VehicleReviews>>(`/api/vehicles/${id}/reviews`)).data.data
}
export async function listBrands(): Promise<{ id: number; name: string }[]> {
  return (await api.get<ApiResponse<{ id: number; name: string }[]>>('/api/brands')).data.data
}
export async function listCategories(): Promise<{ id: number; name: string }[]> {
  return (await api.get<ApiResponse<{ id: number; name: string }[]>>('/api/categories')).data.data
}
