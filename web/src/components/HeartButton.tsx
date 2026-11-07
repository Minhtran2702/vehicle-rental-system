import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addFavorite, favoriteIds, removeFavorite } from '../api/favorites'
import { useAuth } from '../auth/AuthContext'

// Danh sách mã xe yêu thích dùng chung cho mọi nút trái tim trên trang: tải một lần, các nút tự cập nhật theo.
let ids: Set<string> | null = null
let loading: Promise<void> | null = null
let owner: string | null = null // danh sách đang là của tài khoản nào
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function load() {
  if (ids || loading) return
  loading = favoriteIds()
    .then((list) => { ids = new Set(list) })
    .catch(() => { ids = new Set() })
    .finally(() => { loading = null; notify() })
}
/** Gọi khi đăng xuất / đổi tài khoản để lần sau tải lại danh sách của người mới. */
export function resetFavorites() { ids = null; loading = null; notify() }

/**
 * Nút trái tim thêm / bỏ yêu thích. Chưa đăng nhập thì bấm sẽ chuyển tới trang đăng nhập.
 * Đặt trong thẻ <Link> cũng được: nút tự chặn việc mở link.
 */
export default function HeartButton({ vehicleId, withLabel = false, className = '', onToggle }: { vehicleId: string; withLabel?: boolean; className?: string; onToggle?: (on: boolean) => void }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const [, force] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])
  useEffect(() => {
    if (!user) { owner = null; if (ids) resetFavorites(); return }
    if (owner !== user.id) { owner = user.id; resetFavorites() } // đổi tài khoản thì bỏ danh sách cũ
    load()
  }, [user])

  const on = !!user && !!ids?.has(vehicleId)

  async function toggle(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation()
    if (!user) { nav('/login'); return }
    if (busy) return
    setBusy(true)
    try {
      if (on) { await removeFavorite(vehicleId); ids?.delete(vehicleId) }
      else { await addFavorite(vehicleId); (ids ??= new Set()).add(vehicleId) }
      notify()
      onToggle?.(!on)
    } catch { /* lỗi mạng: giữ nguyên trạng thái cũ */ } finally { setBusy(false) }
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={on} aria-label={on ? 'Remove from favorites' : 'Add to favorites'} title={on ? 'Remove from favorites' : 'Add to favorites'}
      className={`inline-flex items-center gap-1.5 transition ${withLabel ? 'rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-red-50' : 'h-9 w-9 justify-center rounded-full bg-white/95 shadow hover:scale-110'} ${on ? 'text-red-600' : 'text-slate-500'} ${className}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M12 21s-7.5-4.6-9.6-9.3C1 8.5 2.6 5 6 5c2 0 3.4 1.1 4 2.2h4C14.6 6.1 16 5 18 5c3.4 0 5 3.5 3.6 6.7C19.5 16.4 12 21 12 21z" />
      </svg>
      {withLabel && (on ? 'Favorited' : 'Favorite')}
    </button>
  )
}
