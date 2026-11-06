import { api } from './client'
import type { ApiResponse } from '../types'
import type { VehicleCard } from './vehicles'

// CV69: xe yêu thích (cần đăng nhập)

export async function listFavorites(): Promise<VehicleCard[]> {
  return (await api.get<ApiResponse<VehicleCard[]>>('/api/favorites')).data.data
}
export async function favoriteIds(): Promise<string[]> {
  return (await api.get<ApiResponse<string[]>>('/api/favorites/ids')).data.data
}
export async function addFavorite(vehicleId: string): Promise<void> {
  await api.post(`/api/favorites/${vehicleId}`)
}
export async function removeFavorite(vehicleId: string): Promise<void> {
  await api.delete(`/api/favorites/${vehicleId}`)
}
