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

/** Mã các đơn đang có thông báo mới (chưa đọc). Dùng để hiện số và làm nổi bật đơn. */
export async function unreadBookingRefs(): Promise<string[]> {
  const r = await listNotifications(0, 50)
  return r.items.filter((n) => !n.read && n.refId && (n.type === 'BOOKING' || n.type === 'PAYMENT')).map((n) => n.refId as string)
}
/** Mở một đơn thì coi như đã xem hết thông báo của đơn đó. */
export async function markBookingRead(bookingId: string): Promise<void> {
  const r = await listNotifications(0, 50)
  await Promise.all(r.items.filter((n) => !n.read && n.refId === bookingId).map((n) => markRead(n.id)))
}
