import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Stats, getStats } from '../../api/adminHien'
import { statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'

function Card({ title, value, sub, to }: { title: string; value: string; sub?: string; to?: string }) {
  const body = (
    <div className="rounded-2xl border bg-white p-5 transition hover:border-road-500">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-1 text-2xl font-extrabold text-brand-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

/** Admin: tổng quan hệ thống (người dùng, xe, đơn, doanh thu, hoa hồng, 6 tháng gần nhất, xe được đặt nhiều). */
export default function AdminDashboard() {
  const [s, setS] = useState<Stats | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { getStats().then(setS).catch((e) => setErr(errorMessage(e))) }, [])
  if (!s) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  const maxRev = Math.max(1, ...s.monthly.map((m) => m.revenue))
  const maxBk = Math.max(1, ...s.monthly.map((m) => m.bookings))
  const maxTop = Math.max(1, ...s.topVehicles.map((v) => v.bookings))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-brand-900">Thống kê tổng quan</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Người dùng" value={String(s.totalUsers)} sub={`${s.customers} khách · ${s.lockedUsers} bị khoá`} to="/admin/users" />
        <Card title="Xe" value={String(s.totalVehicles)} sub={`${s.activeVehicles} đang cho thuê`} />
        <Card title="Đơn đặt xe" value={String(s.totalBookings)} sub={`${s.bookingsByStatus.PENDING ?? 0} chờ duyệt`} to="/admin/bookings" />
        <Card title="Doanh thu (đã thanh toán)" value={vnd(s.revenue)} sub={`Hoa hồng nền tảng 10%: ${vnd(s.commission)}`} />
      </div>

      <section className="rounded-2xl border bg-white p-5">
        <h2 className="mb-4 font-bold text-brand-900">Đơn theo trạng thái</h2>
        <div className="flex flex-wrap gap-3">
          {Object.entries(s.bookingsByStatus).map(([k, n]) => (
            <div key={k} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <Badge status={k} label={statusLabel[k] ?? k} /><span className="font-bold">{n}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="mb-4 font-bold text-brand-900">6 tháng gần nhất</h2>
          <div className="flex h-48 items-end gap-3">
            {s.monthly.map((m) => (
              <div key={m.month} className="flex flex-1 flex-col items-center gap-1" title={`${m.month}: ${m.bookings} đơn, ${vnd(m.revenue)}`}>
                <div className="flex h-36 w-full items-end justify-center gap-1">
                  <div className="w-1/2 rounded-t bg-road-500" style={{ height: `${(m.revenue / maxRev) * 100}%`, minHeight: m.revenue ? 3 : 0 }} />
                  <div className="w-1/2 rounded-t bg-brand-600" style={{ height: `${(m.bookings / maxBk) * 100}%`, minHeight: m.bookings ? 3 : 0 }} />
                </div>
                <span className="text-xs text-slate-500">{m.month.slice(5)}/{m.month.slice(2, 4)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 flex gap-4 text-xs text-slate-600">
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-road-500" />Doanh thu</span>
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-brand-600" />Số đơn</span>
          </p>
        </section>

        <section className="rounded-2xl border bg-white p-5">
          <h2 className="mb-4 font-bold text-brand-900">Xe được đặt nhiều nhất</h2>
          {s.topVehicles.length === 0 ? <p className="text-sm text-slate-500">Chưa có đơn nào.</p> : (
            <ul className="space-y-3">
              {s.topVehicles.map((v) => (
                <li key={v.id}>
                  <div className="mb-1 flex justify-between text-sm"><Link to={`/vehicles/${v.id}`} className="font-medium hover:underline">{v.name}</Link><span className="text-slate-600">{v.bookings} đơn</span></div>
                  <div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-brand-600" style={{ width: `${(v.bookings / maxTop) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
