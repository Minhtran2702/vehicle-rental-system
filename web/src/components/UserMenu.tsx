import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

/** Bấm vào tên người dùng trên thanh trên: mở menu giống Mioto (Tài khoản, Xe yêu thích, Chuyến của tôi…). */
export default function UserMenu() {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  if (!user) return null

  const items = [
    { to: '/profile', label: 'Tài khoản' },
    { to: '/favorites', label: 'Xe yêu thích' },
    { to: '/bookings', label: 'Chuyến của tôi' },
    { to: '/my-vehicles', label: 'Xe của tôi' },
    { to: '/reviews', label: 'Đánh giá' },
    { to: '/ai', label: 'AI gợi ý' },
    ...(hasRole('ADMIN') ? [{ to: '/admin', label: 'Quản trị' }] : []),
  ]
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 hover:bg-slate-50">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{user.fullName.charAt(0).toUpperCase()}</span>
        <span className="hidden max-w-[10rem] truncate text-sm font-medium text-slate-800 sm:block">{user.fullName}</span>
        <svg viewBox="0 0 20 20" className="h-4 w-4 text-slate-500" fill="currentColor" aria-hidden="true"><path d="M5 7l5 6 5-6H5z" /></svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border bg-white py-2 shadow-xl">
          {items.map((i) => (
            <Link key={i.to} to={i.to} role="menuitem" onClick={() => setOpen(false)} className="block px-5 py-2.5 text-sm text-slate-700 hover:bg-slate-50">{i.label}</Link>
          ))}
          <div className="my-1 border-t" />
          <button role="menuitem" onClick={() => { setOpen(false); logout(); navigate('/') }} className="block w-full px-5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50">Đăng xuất</button>
        </div>
      )}
    </div>
  )
}
