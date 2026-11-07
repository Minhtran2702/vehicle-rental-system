import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Month, Stats, getStats } from '../../api/adminHien'
import { statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'

const RANK = ['bg-amber-400 text-white', 'bg-slate-300 text-slate-700', 'bg-orange-300 text-white']

/** Số tiền rút gọn: 95,1 tr / 1,2 tỷ. */
function short(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',') + ' tỷ'
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' tr'
  if (n >= 1e3) return Math.round(n / 1e3) + ' K'
  return String(n)
}

/** Biểu đồ kết hợp: cột = doanh thu (trục trái), đường = số đơn (trục phải). Rê chuột vào một tháng để xem chi tiết. */
function RevenueChart({ data }: { data: Month[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 620, H = 300, L = 56, R = 40, T = 24, B = 40
  const iw = W - L - R, ih = H - T - B
  const niceMax = (v: number) => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))); return Math.ceil(v / p / 2) * p * 2 || 1 }
  const maxRev = niceMax(Math.max(1, ...data.map((m) => m.revenue)))
  const maxBk = Math.max(4, Math.ceil(Math.max(1, ...data.map((m) => m.bookings)) / 4) * 4)
  const step = iw / data.length
  const bw = Math.min(46, step * 0.55)
  const x = (i: number) => L + step * i + step / 2
  const yRev = (v: number) => T + ih - (v / maxRev) * ih
  const yBk = (v: number) => T + ih - (v / maxBk) * ih
  const line = data.map((m, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${yBk(m.bookings)}`).join(' ')
  const ticks = [0, 1, 2, 3, 4]
  const hv = hover != null ? data[hover] : null
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Biểu đồ doanh thu và số đơn theo tháng">
        <defs>
          <linearGradient id="revBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f6c453" /><stop offset="100%" stopColor="#e8a317" /></linearGradient>
          <linearGradient id="bkArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2b5788" stopOpacity="0.18" /><stop offset="100%" stopColor="#2b5788" stopOpacity="0" /></linearGradient>
        </defs>
        {ticks.map((t) => {
          const y = T + (ih / 4) * t
          return (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y} y2={y} stroke="#e5e9f0" strokeDasharray={t === 4 ? undefined : '4 4'} />
              <text x={L - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#8a97a8">{short(maxRev - (maxRev / 4) * t)}</text>
              <text x={W - R + 8} y={y + 4} textAnchor="start" fontSize="11" fill="#2b5788">{Math.round(maxBk - (maxBk / 4) * t)}</text>
            </g>
          )
        })}
        {hover != null && <rect x={L + step * hover} y={T} width={step} height={ih} fill="#2b5788" opacity="0.05" rx="8" />}
        {data.map((m, i) => (
          <g key={m.month}>
            <rect x={x(i) - bw / 2} y={yRev(m.revenue)} width={bw} height={Math.max(T + ih - yRev(m.revenue), m.revenue ? 2 : 0)} rx="6" fill="url(#revBar)" opacity={hover == null || hover === i ? 1 : 0.55} />
            <text x={x(i)} y={H - 14} textAnchor="middle" fontSize="12" fontWeight={hover === i ? 700 : 500} fill={hover === i ? '#142a42' : '#64748b'}>T{m.month.slice(5)}/{m.month.slice(2, 4)}</text>
          </g>
        ))}
        <path d={`${line} L${x(data.length - 1)},${T + ih} L${x(0)},${T + ih} Z`} fill="url(#bkArea)" />
        <path d={line} fill="none" stroke="#2b5788" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((m, i) => (
          <g key={m.month}>
            <circle cx={x(i)} cy={yBk(m.bookings)} r={hover === i ? 6 : 4.5} fill="#fff" stroke="#2b5788" strokeWidth="2.5" />
            <text x={x(i)} y={yBk(m.bookings) - 11} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2b5788">{m.bookings}</text>
          </g>
        ))}
        {data.map((m, i) => (
          <rect key={m.month} x={L + step * i} y={T} width={step} height={ih + B} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
        ))}
      </svg>
      {hv && hover != null && (
        <div className="pointer-events-none absolute top-2 rounded-xl border bg-white px-3 py-2 text-xs shadow-lg" style={{ left: `${Math.min(Math.max((x(hover) / W) * 100, 14), 80)}%`, transform: 'translateX(-50%)' }}>
          <p className="font-bold text-brand-900">Tháng {hv.month.slice(5)}/{hv.month.slice(0, 4)}</p>
          <p><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-amber-400" />Doanh thu: <b>{vnd(hv.revenue)}</b></p>
          <p><i className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand-600" />Số đơn: <b>{hv.bookings}</b></p>
        </div>
      )}
      <div className="mt-1 flex justify-center gap-5 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded bg-amber-400" />Doanh thu (trục trái)</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 rounded bg-brand-600" />Số đơn (trục phải)</span>
      </div>
    </div>
  )
}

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

  const totalRev = s.monthly.reduce((a, m) => a + m.revenue, 0)
  const totalBk = s.monthly.reduce((a, m) => a + m.bookings, 0)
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

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="rounded-2xl border bg-white p-6 shadow-sm xl:col-span-3">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-brand-900">Doanh thu &amp; số đơn 6 tháng gần nhất</h2>
              <p className="text-xs text-slate-500">Cột là doanh thu đã thanh toán, đường là số chuyến thuê theo tháng nhận xe</p>
            </div>
            <div className="flex gap-3 text-right">
              <div className="rounded-xl bg-amber-50 px-3 py-2"><p className="text-[11px] font-semibold text-amber-700">Doanh thu 6 tháng</p><p className="text-base font-extrabold text-brand-900">{short(totalRev)}</p></div>
              <div className="rounded-xl bg-brand-50 px-3 py-2"><p className="text-[11px] font-semibold text-brand-600">Tổng số đơn</p><p className="text-base font-extrabold text-brand-900">{totalBk}</p></div>
            </div>
          </div>
          <RevenueChart data={s.monthly} />
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm xl:col-span-2">
          <h2 className="text-lg font-extrabold text-brand-900">Xe được đặt nhiều nhất</h2>
          <p className="mb-4 text-xs text-slate-500">Top 5 theo số chuyến thuê (không tính đơn bị từ chối / huỷ)</p>
          {s.topVehicles.length === 0 ? <p className="text-sm text-slate-500">Chưa có đơn nào.</p> : (
            <ol className="space-y-4">
              {s.topVehicles.map((v, i) => (
                <li key={v.id} className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${RANK[i] ?? 'bg-slate-100 text-slate-500'}`}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <Link to={`/vehicles/${v.id}`} className="truncate font-semibold text-brand-900 hover:underline">{v.name}</Link>
                      <span className="shrink-0 text-sm font-extrabold text-brand-600">{v.bookings} <span className="text-xs font-medium text-slate-500">đơn</span></span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700 transition-all" style={{ width: `${Math.max((v.bookings / maxTop) * 100, 4)}%` }} />
                    </div>
                    {v.reviews ? (
                      <p className="mt-1 text-xs text-slate-500"><span className="text-amber-500">★</span> <b className="text-slate-700">{Number(v.rating ?? 0).toFixed(1)}</b> · {v.reviews} đánh giá</p>
                    ) : <p className="mt-1 text-xs text-slate-400">Chưa có đánh giá</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}
