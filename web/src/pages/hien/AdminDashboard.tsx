import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Insights, Month, Stats, getInsights, getStats } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'

/** Short amount: 95.1M / 1.2B. */
function short(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M'
  if (n >= 1e3) return Math.round(n / 1e3) + ' K'
  return String(n)
}

/** Combo chart: cột = doanh thu (trục trái), đường = số đơn (trục phải). Rê chuột vào một tháng để xem chi tiết. */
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
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Chart of monthly revenue and number of bookings">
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
            <text x={x(i)} y={H - 14} textAnchor="middle" fontSize="12" fontWeight={hover === i ? 700 : 500} fill={hover === i ? '#142a42' : '#64748b'}>{m.month.slice(5)}/{m.month.slice(2, 4)}</text>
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
          <p className="font-bold text-brand-900">Month {hv.month.slice(5)}/{hv.month.slice(0, 4)}</p>
          <p><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-amber-400" />Revenue: <b>{vnd(hv.revenue)}</b></p>
          <p><i className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand-600" />Bookings: <b>{hv.bookings}</b></p>
        </div>
      )}
      <div className="mt-1 flex justify-center gap-5 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded bg-amber-400" />Revenue (left axis)</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 rounded bg-brand-600" />Bookings (right axis)</span>
      </div>
    </div>
  )
}

function Delta({ cur, prev, invert }: { cur: number; prev: number; invert?: boolean }) {
  if (prev === 0 && cur === 0) return <span className="text-xs text-slate-400">no change</span>
  if (prev === 0) return <span className="text-xs font-semibold text-emerald-600">new</span>
  const pct = Math.round(((cur - prev) / prev) * 100)
  const good = invert ? pct <= 0 : pct >= 0
  return <span className={`text-xs font-semibold ${pct === 0 ? 'text-slate-400' : good ? 'text-emerald-600' : 'text-red-600'}`}>{pct > 0 ? '▲' : pct < 0 ? '▼' : '='} {Math.abs(pct)}% vs previous 30 days</span>
}

function Kpi({ title, value, cur, prev, hint }: { title: string; value: string; cur: number; prev: number; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-white p-5">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-1 text-2xl font-extrabold text-brand-900">{value}</p>
      <div className="mt-1"><Delta cur={cur} prev={prev} /></div>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

function Alert({ title, count, hint, to }: { title: string; count: number; hint: string; to: string }) {
  const bad = count > 0
  return (
    <Link to={to} className={`block rounded-2xl border p-4 transition hover:shadow-md ${bad ? 'border-amber-300 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
      <div className="flex items-center justify-between">
        <p className={`text-sm font-semibold ${bad ? 'text-amber-800' : 'text-emerald-800'}`}>{title}</p>
        <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-extrabold ${bad ? 'bg-amber-400 text-white' : 'bg-emerald-500 text-white'}`}>{bad ? count : '✓'}</span>
      </div>
      <p className="mt-1 text-xs text-slate-600">{bad ? hint : 'All clear'}</p>
    </Link>
  )
}

function Rate({ label, pct, goodAbove, hint, invert }: { label: string; pct: number; goodAbove: number; hint: string; invert?: boolean }) {
  const ok = invert ? pct <= goodAbove : pct >= goodAbove
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-sm font-semibold text-brand-900">{label}</span>
        <span className={`text-sm font-extrabold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>{pct}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-400'}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  )
}

const pctOf = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 100))

/** Admin overview: what needs action now, how the marketplace is doing, and where the money comes from. */
export default function AdminDashboard() {
  const [s, setS] = useState<Stats | null>(null)
  const [ins, setIns] = useState<Insights | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    getStats().then(setS).catch((e) => setErr(errorMessage(e)))
    getInsights().then(setIns).catch((e) => setErr(errorMessage(e)))
  }, [])
  if (!s || !ins) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  const { current: c, previous: p, attention: a } = ins
  const acceptance = pctOf(c.accepted, c.accepted + c.rejected)
  const cancelRate = pctOf(c.cancelled, c.requests)
  const completion = pctOf(c.completed, c.accepted)
  const utilization = Math.round(ins.utilization * 100)
  const maxCat = Math.max(1, ...ins.categories.map((x) => x.revenue))
  const maxOwner = Math.max(1, ...ins.topOwners.map((x) => x.revenue))
  const totalRev = s.monthly.reduce((x, m) => x + m.revenue, 0)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-900">Overview</h1>
        <p className="text-sm text-slate-500">Numbers cover the last 30 days and are compared with the 30 days before.</p>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-extrabold text-brand-900">Needs your attention</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Alert title="Open vehicle reports" count={a.openReports} hint="Users reported vehicles, review and decide" to="/admin/reports" />
          <Alert title="Bookings waiting over 24h" count={a.stalePendingBookings} hint={`Owners have not answered (${a.pendingBookings} pending in total)`} to="/admin/bookings" />
          <Alert title="Overdue returns" count={a.overdueRentals} hint="Return time passed but the trip is still in progress" to="/admin/bookings" />
          <Alert title="Low-rated vehicles" count={a.lowRatedCount} hint="Average rating below 3.5 with 2+ reviews" to="/admin/vehicles" />
          <Alert title="Idle vehicles" count={a.idleCount} hint="Listed but not rented for 60+ days" to="/admin/vehicles" />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold text-brand-900">Last 30 days</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Kpi title="Revenue (paid, net of refunds)" value={vnd(c.revenue)} cur={c.revenue} prev={p.revenue} hint={`Platform commission 10%: ${vnd(c.commission)}`} />
          <Kpi title="Booking requests" value={String(c.requests)} cur={c.requests} prev={p.requests} hint={`${c.completed} completed trips`} />
          <Kpi title="New users" value={String(c.newUsers)} cur={c.newUsers} prev={p.newUsers} hint={`${s.totalUsers} users in total · ${s.lockedUsers} locked`} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-extrabold text-brand-900">Marketplace health</h2>
          <p className="mb-5 text-xs text-slate-500">Are renters and owners getting what they came for?</p>
          <div className="space-y-5">
            <Rate label="Owner acceptance rate" pct={acceptance} goodAbove={80} hint="Accepted ÷ (accepted + rejected). Low means owners turn renters away." />
            <Rate label="Cancellation rate" pct={cancelRate} goodAbove={10} invert hint="Cancelled ÷ all requests. High means friction or unreliable owners." />
            <Rate label="Trip completion rate" pct={completion} goodAbove={90} hint="Completed ÷ accepted bookings." />
            <Rate label="Fleet utilization" pct={utilization} goodAbove={30} hint={`Rented days ÷ available days across ${ins.activeFleet} active vehicles. Low means too many idle cars.`} />
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-brand-900">Revenue &amp; bookings over the last 6 months</h2>
              <p className="text-xs text-slate-500">Bars show paid revenue, the line shows the number of trips by pickup month</p>
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-right"><p className="text-[11px] font-semibold text-amber-700">6-month revenue</p><p className="text-base font-extrabold text-brand-900">{short(totalRev)}</p></div>
          </div>
          <RevenueChart data={s.monthly} />
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-brand-900">Revenue by vehicle category</h2>
          <p className="mb-4 text-xs text-slate-500">Last 90 days. Shows which kinds of cars to recruit more of.</p>
          {ins.categories.length === 0 ? <p className="text-sm text-slate-500">No data yet.</p> : (
            <ul className="space-y-3">
              {ins.categories.map((x) => (
                <li key={x.name}>
                  <div className="flex items-baseline justify-between text-sm"><span className="font-semibold text-brand-900">{x.name}</span><span className="text-slate-600"><b>{short(x.revenue)}</b> · {x.bookings} trips</span></div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700" style={{ width: `${Math.max((x.revenue / maxCat) * 100, 3)}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-brand-900">Top owners</h2>
          <p className="mb-4 text-xs text-slate-500">Last 90 days by paid revenue. These are the owners to keep happy.</p>
          {ins.topOwners.length === 0 ? <p className="text-sm text-slate-500">No data yet.</p> : (
            <ul className="space-y-3">
              {ins.topOwners.map((o, i) => (
                <li key={o.id} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-extrabold text-brand-700">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2"><Link to={`/admin/users/${o.id}`} className="truncate font-semibold text-brand-900 hover:underline">{o.name}</Link><span className="shrink-0 text-sm font-extrabold text-brand-600">{short(o.revenue)}</span></div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.max((o.revenue / maxOwner) * 100, 3)}%` }} /></div>
                    <p className="mt-0.5 text-xs text-slate-500">{o.vehicles} vehicles · {o.trips} trips</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-brand-900">Vehicles to review: low rating</h2>
          <p className="mb-4 text-xs text-slate-500">Average below 3.5 with at least 2 reviews. Contact the owner or hide the listing.</p>
          {a.lowRated.length === 0 ? <p className="text-sm text-emerald-700">All vehicles are rated well.</p> : (
            <ul className="divide-y">
              {a.lowRated.map((v) => (
                <li key={v.id} className="flex items-center justify-between py-2 text-sm">
                  <div className="min-w-0"><Link to={`/vehicles/${v.id}`} className="block truncate font-semibold text-brand-900 hover:underline">{v.name}</Link><span className="text-xs text-slate-500">Owner: {v.owner}</span></div>
                  <span className="shrink-0 font-bold text-red-600">★ {Number(v.rating).toFixed(1)} <span className="text-xs font-medium text-slate-500">({v.reviews})</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-brand-900">Vehicles to review: idle</h2>
          <p className="mb-4 text-xs text-slate-500">Listed for over 60 days without a trip. Suggest a lower price or better photos.</p>
          {a.idle.length === 0 ? <p className="text-sm text-emerald-700">Every listed vehicle has been rented recently.</p> : (
            <ul className="divide-y">
              {a.idle.map((v) => (
                <li key={v.id} className="flex items-center justify-between py-2 text-sm">
                  <Link to={`/vehicles/${v.id}`} className="truncate font-semibold text-brand-900 hover:underline">{v.name}</Link>
                  <span className="shrink-0 text-xs text-slate-500">Owner: {v.owner}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
