import type { AuthUser } from '../types'

// Dữ liệu giả dùng chung. Mỗi người thêm dữ liệu giả của chức năng mình vào file riêng trong thư mục mocks.
export const mockUsers: (AuthUser & { password: string })[] = [
  { id: '1', email: 'admin@vrs.local', fullName: 'Quản trị viên', role: 'ADMIN', password: '123456' },
  { id: '2', email: 'owner@vrs.local', fullName: 'Nguyễn Chủ Xe', role: 'CUSTOMER', password: '123456' },
  { id: '3', email: 'user@vrs.local', fullName: 'Trần Khách Thuê', role: 'CUSTOMER', password: '123456' },
]
