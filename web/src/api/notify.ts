import { api } from './client'
import type { ApiResponse } from '../types'

// Thông báo trong ứng dụng (CV69)
export interface Noti { id: number; title: string; message: string; type: string; read: boolean; createdAt: string; refId: string | null }
export interface NotiPage { items: Noti[]; page: number; size: number; totalItems: number; totalPages: number }

export async function listNotifications(page = 0, size = 20): Promise<NotiPage> {
  return (await api.get<ApiResponse<NotiPage>>('/api/notifications', { params: { page, size } })).data.data
}
export async function unreadCount(): Promise<number> {
  return (await api.get<ApiResponse<{ count: number }>>('/api/notifications/unread-count')).data.data.count
}
export async function markRead(id: number): Promise<void> {
  await api.patch(`/api/notifications/${id}/read`)
}
export async function markAllRead(): Promise<void> {
  await api.post('/api/notifications/read-all')
}
export async function deleteReadNotifications(): Promise<number> {
  return (await api.delete<ApiResponse<{ deleted: number }>>('/api/notifications/read')).data.data.deleted
}
