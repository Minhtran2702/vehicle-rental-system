import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookedVehicle, Point, TopBooked, getTopBooked } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'

type Period = 'day' | 'week' | 'month'
const PERIODS: { key: Period; label: string; hint: string; prev: string }[] = [
  { key: 'day', label: 'Today', hint: 'today', prev: 'yesterday' },
  { key: 'week', label: 'This week', hint: 'this week (from Monday)', prev: 'the same days last week' },
  { key: 'month', label: 'This month', hint: 'this month (from the 1st)', prev: 'the same days last month' },
]
const MEDAL = [
  { ring: 'from-amber-300 to-amber-500', badge: 'bg-amber-400', label: '1st' },
  { ring: 'from-slate-300 to-slate-400', badge: 'bg-slate-400', label: '2nd' },
  { ring: 'from-orange-300 to-orange-500', badge: 'bg-orange-400', label: '3rd' },
]

function Delta({ cur, prev, label }: { cur: number; prev: number; label: string }) {
  if (prev === 0 && cur === 0) return <p className="mt-1 text-xs text-slate-400">No change vs {label}</p>
  if (prev === 0) return <p className="mt-1 text-xs font-semibold text-emerald-600">▲ new vs {label}</p>
  const pct = Math.round(((cur - prev) / prev) * 100)
  const up = pct >= 0
  return <p className={`mt-1 text-xs font-semibold ${up ? 'text-emerald-600' : 'text-red-600'}`}>{up ? '▲' : '▼'} {Math.abs(pct)}% <span className="font-normal text-slate-400">vs {label}</span></p>
}

function Kpi({ title, value, children, dark }: { title: string; value: string; children?: React.ReactNode; dark?: boolean }) {
  return (
    <div className={`rounded-2xl p-5 ${dark ? 'bg-brand-900 text-white' : 'border bg-white'}`}>
      <p className={`text-sm ${dark ? 'text-brand-100' : 'text-slate-500'}`}>{title}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
      {children}
    </div>
  )
}

function Need({ title, count, hint, to }: { title: string; count: number; hint: string; to: string }) {
  const ok = count === 0
  return (
    <Link to={to} className={`rounded-xl border p-4 transition hover:shadow ${ok ? 'border-emerald-200 bg-emerald-50' : 'border-amber-300 bg-amber-50'}`}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-brand-900">{title}</span>
        <span className={`flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-sm font-extrabold text-white ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`}>{ok ? '✓' : count}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{ok ? 'All clear' : hint}</p>
    </Link>
  )
}

function Trend({ data, day }: { data: Point[]; day: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.bookings))
  const every = data.length > 12 ? Math.ceil(data.length / 8) : 1
  return (
    <div>
      <div className="flex h-44 items-end gap-1" onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => (
          <div key={d.label} className="relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
            {hover === i && <span className="absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-brand-900 px-2 py-0.5 text-xs text-white">{day ? `${d.label}:00` : d.label} · {d.bookings}</span>}
            <div className={`w-full rounded-t ${d.bookings ? 'bg-brand-500' : 'bg-slate-100'} ${hover === i ? 'opacity-100' : 'opacity-80'}`} style={{ height: `${Math.max(d.bookings ? 6 : 3, (d.bookings / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1 text-[10px] text-slate-400">
        {data.map((d, i) => <span key={d.label} className="flex-1 text-center">{i % every === 0 ? d.label : ''}</span>)}
      </div>
    </div>
  )
}

function Podium({ v, i }: { v: BookedVehicle; i: number }) {
  const m = MEDAL[i]
  return (
    <div className={`relative rounded-2xl bg-gradient-to-br ${m.ring} p-[2px] shadow-md`}>
      <div className="h-full rounded-[14px] bg-white p-5">
        <span className={`absolute right-4 top-4 rounded-full ${m.badge} px-2.5 py-0.5 text-xs font-extrabold text-white`}>{m.label}</span>
        <p className="text-4xl font-extrabold text-brand-900">{v.bookings}<span className="ml-1 text-sm font-semibold text-slate-400">booking{v.bookings > 1 ? 's' : ''}</span></p>
        <Link to={`/vehicles/${v.vehicleId}`} className="mt-2 block truncate text-lg font-bold text-brand-900 hover:underline">{v.name}</Link>
        <p className="text-xs uppercase tracking-wide text-slate-400">{v.plate}</p>
        <div className="mt-4 flex items-center gap-2 border-t pt-3 text-sm text-slate-600">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{v.owner.trim().charAt(0).toUpperCase()}</span>
          <span className="truncate">{v.owner}</span>
          <span className="ml-auto font-semibold text-brand-700">{vnd(v.revenue)}</span>
        </div>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const [period, setPeriod] = useState<Period>('day')
  const [d, setD] = useState<TopBooked | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    setD(null); setErr('')
    getTopBooked(period).then((r) => {
      if (!r.series || !r.needs) throw new Error('The backend is still running the old version. Please stop it and run it again.')
      setD(r)
    }).catch((e) => setErr(errorMessage(e)))
  }, [period])

  const cur = PERIODS.find((p) => p.key === period)!
  const catMax = Math.max(1, ...(d?.categories.map((c) => c.bookings) ?? [1]))
  const rest = d?.vehicles.slice(3) ?? []
  const restMax = Math.max(1, ...(d?.vehicles.map((v) => v.bookings) ?? [1]))

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Overview</h1>
          <p className="text-sm text-slate-500">{cur.label} vs {cur.prev}</p>
        </div>
        <div className="inline-flex rounded-full bg-slate-200/70 p-1">
          {PERIODS.map((p) => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${period === p.key ? 'bg-white text-brand-900 shadow' : 'text-slate-500 hover:text-brand-900'}`}>{p.label}</button>
          ))}
        </div>
      </div>

      {err && <p className="text-red-600">{err}</p>}
      {!d && !err && <Spinner />}

      {d && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi dark title="Paid bookings" value={String(d.totalBookings)}><Delta cur={d.totalBookings} prev={d.prevBookings} label={cur.prev} /></Kpi>
            <Kpi title="Revenue" value={vnd(d.revenue)}><Delta cur={d.revenue} prev={d.prevRevenue} label={cur.prev} /></Kpi>
            <Kpi title="Platform earnings" value={vnd(d.commission)}>
              <p className="mt-1 text-xs text-slate-400">10% commission{d.couponCost > 0 ? <> − <span className="font-semibold text-purple-700">{vnd(d.couponCost)}</span> coupons paid by the platform</> : ''}</p>
            </Kpi>
            <Kpi title="New users" value={String(d.newUsers)}><p className="mt-1 text-xs text-slate-400">Signed up {cur.hint}</p></Kpi>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-extrabold text-brand-900">Needs your attention</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Need title="Overdue returns" count={d.needs.overdueReturns} hint="Return time passed, trip still in progress" to="/admin/bookings" />
              <Need title="Awaiting payment" count={d.needs.awaitingPayment} hint="Unpaid bookings, auto-cancelled after 15 min" to="/admin/bookings" />
              <Need title="Low-rated vehicles" count={d.needs.lowRated} hint="Average rating below 4 stars" to="/admin/vehicles?sort=rating_asc" />
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-lg font-extrabold text-brand-900">Booking activity</h2>
              <p className="mb-6 text-xs text-slate-500">{period === 'day' ? 'Bookings per hour today' : 'Bookings per day'} · find the busy times</p>
              <Trend data={d.series} day={period === 'day'} />
            </section>
            <section className="rounded-2xl border bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-brand-900">By vehicle type</h2>
              <p className="mb-4 text-xs text-slate-500">Which categories renters choose</p>
              {d.categories.length === 0 ? <p className="text-sm text-slate-400">No data yet</p> : (
                <div className="space-y-3">
                  {d.categories.map((c) => (
                    <div key={c.name}>
                      <div className="flex justify-between text-sm"><span className="font-medium text-brand-900">{c.name}</span><span className="text-slate-500">{c.bookings} · {Math.round((c.bookings / Math.max(1, d.totalBookings)) * 100)}%</span></div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${(c.bookings / catMax) * 100}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section>
            <h2 className="mb-3 text-lg font-extrabold text-brand-900">Most booked vehicles</h2>
            {d.vehicles.length === 0 ? (
              <div className="rounded-2xl border border-dashed bg-white py-14 text-center"><p className="text-4xl">🚗</p><p className="mt-2 font-semibold text-brand-900">No paid bookings {cur.hint}</p><p className="text-sm text-slate-500">Try a longer period.</p></div>
            ) : (
              <>
                <div className="grid gap-5 md:grid-cols-3">{d.vehicles.slice(0, 3).map((v, i) => <Podium key={v.vehicleId} v={v} i={i} />)}</div>
                {rest.length > 0 && (
                  <div className="mt-5 overflow-hidden rounded-2xl border bg-white shadow-sm">
                    {rest.map((v, i) => (
                      <div key={v.vehicleId} className="flex items-center gap-4 border-b px-5 py-3 last:border-0">
                        <span className="w-6 text-center text-sm font-bold text-slate-400">{i + 4}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3"><Link to={`/vehicles/${v.vehicleId}`} className="truncate font-semibold text-brand-900 hover:underline">{v.name}</Link><span className="text-sm font-bold text-brand-900">{v.bookings}</span></div>
                          <p className="truncate text-xs text-slate-500">{v.owner} · {v.plate} · {vnd(v.revenue)}</p>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(v.bookings / restMax) * 100}%` }} /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>

          {d.owners.length > 0 && (
            <section className="rounded-2xl border bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-brand-900">Top owners</h2>
              <p className="mb-4 text-xs text-slate-500">Who brings in the most bookings, how much the platform earns from them after covering coupons,</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] table-fixed text-left text-sm">
                  <colgroup><col className="w-12" /><col /><col className="w-28" /><col className="w-44" /><col className="w-48" /><col className="w-44" /></colgroup>
                  <thead className="text-xs uppercase text-slate-400">
                    <tr><th className="pb-2 pl-1">#</th><th className="pb-2">Owner</th><th className="pb-2 text-right">Bookings</th><th className="pb-2 text-right">Revenue</th><th className="pb-2 pl-8">Share</th><th className="pb-2 text-right">Platform earns</th></tr>
                  </thead>
                  <tbody>
                    {d.owners.map((o, i) => {
                      const share = d.revenue > 0 ? Math.round((o.revenue / d.revenue) * 100) : 0
                      return (
                        <tr key={o.owner} className="border-t">
                          <td className="py-3 pl-1 font-bold text-slate-400">{i + 1}</td>
                          <td className="py-3"><div className="flex items-center gap-2"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{o.owner.trim().charAt(0).toUpperCase()}</span><span className="truncate font-semibold text-brand-900">{o.owner}</span></div></td>
                          <td className="py-3 text-right font-semibold tabular-nums">{o.bookings}</td>
                          <td className="py-3 text-right tabular-nums">{vnd(o.revenue)}</td>
                          <td className="py-3 pl-8"><div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${share}%` }} /></div><span className="w-9 text-xs tabular-nums text-slate-500">{share}%</span></div></td>
                          <td className="py-3 text-right tabular-nums"><span className={o.commission < 0 ? 'text-red-600' : 'text-emerald-700'}>{vnd(o.commission)}</span>{o.couponCost > 0 && <span className="block text-[11px] text-purple-700">after − {vnd(o.couponCost)} coupons</span>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
