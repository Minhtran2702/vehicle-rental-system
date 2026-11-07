import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { unreadCount } from '../api/notify'

/** Chuông thông báo ở thanh trên: hiện số chưa đọc, tự cập nhật mỗi 30 giây. Bấm để vào trang thông báo. */
export default function NotificationBell() {
  const [n, setN] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () => unreadCount().then((c) => { if (alive) setN(c) }).catch(() => {})
    load()
    const t = setInterval(load, 30000)
    window.addEventListener('vrs-notifications-changed', load)
    return () => { alive = false; clearInterval(t); window.removeEventListener('vrs-notifications-changed', load) }
  }, [])
  return (
    <Link to="/notifications" aria-label={`Notifications${n ? `, ${n} unread` : ''}`} className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" /><path d="M10 19a2 2 0 0 0 4 0" />
      </svg>
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{n > 99 ? '99+' : n}</span>}
    </Link>
  )
}
