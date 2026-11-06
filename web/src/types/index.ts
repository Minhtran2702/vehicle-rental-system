// Khớp với backend: ApiResponse<T> và PageResponse<T>
export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  timestamp: string
}

export interface PageResponse<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export type Role = 'CUSTOMER' | 'ADMIN'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  role: Role
  avatarUrl?: string | null
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

