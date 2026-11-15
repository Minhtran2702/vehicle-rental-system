import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AdminVehicle, listAdminVehicles, setVehicleStatus } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { vnd } from '../../components/CarCard'
import ReasonModal from '../../components/ReasonModal'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

const TAB_DEFS: { key: string; label: string; test: (v: AdminVehicle) => boolean; always?: boolean }[] = [
  { key: 'ALL', label: 'All', test: () => true, always: true },
  { key: 'FREE', label: 'Available', test: (v) => v.status === 'ACTIVE' && v.rentalState === 'FREE', always: true },
  { key: 'RENTED', label: 'In a contract', test: (v) => v.rentalState === 'RENTED', always: true },
  { key: 'BOOKED', label: 'Booked soon', test: (v) => v.rentalState === 'BOOKED', always: true },
  // các trạng thái ít gặp chỉ hiện khi đang có xe ở trạng thái đó
  { key: 'HIDDEN', label: 'Hidden', test: (v) => v.status === 'HIDDEN' },
  { key: 'MAINTENANCE', label: 'Maintenance', test: (v) => v.status === 'MAINTENANCE' },
  { key: 'INACTIVE', label: 'Suspended', test: (v) => v.status === 'INACTIVE' },
]
const RENTAL: Record<string, [string, string]> = {
  RENTED: ['In a contract', 'bg-blue-50 text-blue-700'],
  BOOKED: ['Booked soon', 'bg-indigo-50 text-indigo-700'],
  FREE: ['Available', 'bg-emerald-50 text-emerald-700'],
}
const LABEL: Record<string, [string, string]> = {
  ACTIVE: ['Being rented', 'bg-emerald-50 text-emerald-700'],
  INACTIVE: ['Suspended', 'bg-slate-100 text-slate-600'],
  MAINTENANCE: ['Maintenance', 'bg-amber-50 text-amber-700'],
  HIDDEN: ['Hidden', 'bg-red-50 text-red-700'],
}

/** Admin: xem toàn bộ xe và chủ xe, ẩn xe vi phạm hoặc cho hiện lại. */
export default function AdminVehicles() {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [all, setAll] = useState<AdminVehicle[] | null>(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('ALL')
  // chỉ chọn được một nhóm sao mỗi lần (stars có tối đa 1 phần tử); đi từ ô "Low-rated vehicles" ở Overview thì xếp điểm thấp lên trước
  const [stars, setStars] = useState<number[]>([])
  const [sort, setSort] = useState(['rating_asc', 'price_asc', 'price_desc'].includes(sp.get('sort') ?? '') ? (sp.get('sort') as string) : '')
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState('')
  const [hideTarget, setHideTarget] = useState<AdminVehicle | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // Tải toàn bộ xe một lần, sau đó lọc / xếp / chuyển trang ngay trên máy nên bấm là ra kết quả liền
  useEffect(() => {
    (async () => {
      const out: AdminVehicle[] = []
      for (let p = 0; ; p++) {
        const r = await listAdminVehicles({ page: p, size: 100 })
        out.push(...r.items)
        if (p + 1 >= r.totalPages) break
      }
      setAll(out)
    })().catch((e) => setErr(errorMessage(e)))
  }, [])

  const bucket = (v: AdminVehicle) => (v.totalReviews === 0 ? 0 : Math.min(5, Math.max(1, Math.floor(Number(v.averageRating)))))
  const counts = useMemo(() => {
    const c: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    ;(all ?? []).forEach((v) => { c[bucket(v)]++ })
    return c
  }, [all])
  const tabCounts = useMemo(() => Object.fromEntries(TAB_DEFS.map((t) => [t.key, (all ?? []).filter(t.test).length])) as Record<string, number>, [all])
  const toggleStar = (n: number) => { setStars((c) => (c.includes(n) ? [] : [n])); setPage(0) }

  const PER_PAGE = 12
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = (all ?? []).filter((v) => TAB_DEFS.find((t) => t.key === tab)!.test(v)
      && (!needle || `${v.name} ${v.licensePlate} ${v.ownerName ?? ''}`.toLowerCase().includes(needle))
      && (stars.length ? stars.includes(bucket(v)) : !sort.startsWith('rating_') || bucket(v) >= 1))
    if (sort === 'rating_asc') list = [...list].sort((a, b) => Number(a.averageRating) - Number(b.averageRating) || b.totalReviews - a.totalReviews)
    else if (sort === 'rating_desc') list = [...list].sort((a, b) => Number(b.averageRating) - Number(a.averageRating) || b.totalReviews - a.totalReviews)
    else if (sort === 'price_asc') list = [...list].sort((a, b) => Number(a.pricePerDay) - Number(b.pricePerDay))
    else if (sort === 'price_desc') list = [...list].sort((a, b) => Number(b.pricePerDay) - Number(a.pricePerDay))
    else list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return list
  }, [all, q, tab, stars, sort])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const items = filtered.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE)

  async function apply(v: AdminVehicle, hide: boolean, reason?: string) {
    setBusyId(v.id)
    try {
      const nv = await setVehicleStatus(v.id, hide ? 'HIDDEN' : 'ACTIVE', reason)
      setAll((d) => d && d.map((x) => (x.id === nv.id ? nv : x)))
      setMsg(hide ? 'Vehicle hidden' : 'Vehicle shown again')
    } catch (x) { setErr(errorMessage(x)) } finally { setBusyId('') }
  }

  // Ẩn thì hỏi lý do trước; hiện lại thì làm luôn
  function toggle(v: AdminVehicle) {
    if (v.status !== 'HIDDEN') setHideTarget(v)
    else apply(v, false)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Vehicles</h1>
          <p className="text-sm text-slate-500">{all ? `${filtered.length} xe` : 'Loading…'}</p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {TAB_DEFS.filter((t) => t.always || tabCounts[t.key] > 0).map((t) => (
            <button key={t.key} onClick={() => { setTab(t.key); setPage(0) }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${tab === t.key ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900'}`}>
              {t.label} <span className="text-xs text-slate-400">{tabCounts[t.key]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mb-4 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-semibold text-brand-900">Rating</span>
            {[5, 4, 3, 2, 1].map((n) => {
              const on = stars.includes(n)
              return (
                <button key={n} onClick={() => toggleStar(n)}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${on ? 'border-amber-400 bg-amber-400 text-white shadow-sm' : 'bg-white text-slate-600 hover:border-amber-300'}`}>
                  <span>{n}</span><span className={on ? 'text-white' : 'text-amber-400'}>★</span>
                  <span className={`rounded-full px-1.5 text-xs ${on ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>{counts[n]}</span>
                </button>
              )
            })}
            <button onClick={() => toggleStar(0)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${stars.includes(0) ? 'border-slate-500 bg-slate-600 text-white' : 'bg-white text-slate-600 hover:border-slate-400'}`}>
              No reviews <span className={`rounded-full px-1.5 text-xs ${stars.includes(0) ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>{counts[0]}</span>
            </button>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">Sort by
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0) }} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm">
              <option value="">Newest</option>
              <option value="rating_desc">Rating: high to low</option>
              <option value="rating_asc">Rating: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="price_asc">Price: low to high</option>
            </select>
          </label>
        </div>
      </div>
      <div className="mb-4">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search by vehicle name, license plate, owner name…"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
      </div>

      {!all ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : items.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-slate-500">No matching vehicles.</div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
          {items.map((v) => {
            const [label, tint] = v.status === 'ACTIVE' ? RENTAL[v.rentalState] ?? RENTAL.FREE : LABEL[v.status] ?? [v.status, 'bg-slate-100 text-slate-600']
            return (
              <li key={v.id} onClick={() => nav(`/vehicles/${v.id}`)} className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition hover:bg-slate-50">
                {v.imageUrl ? <img src={v.imageUrl} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" /> : <div className="h-14 w-20 shrink-0 rounded-lg bg-slate-100" />}
                <div className="min-w-0 flex-1 basis-48">
                  <span className="font-semibold text-brand-900">{v.name}</span>
                  <p className="truncate text-sm text-slate-500">{v.licensePlate} · Owner: {v.ownerName ?? '—'}</p>
                </div>
                <div className="hidden w-32 text-sm md:block">
                  <p className="font-medium text-slate-700">{vnd(v.pricePerDay)}</p>
                  <p className="text-xs text-slate-500">★ {Number(v.averageRating).toFixed(1)} ({v.totalReviews})</p>
                </div>
                <span className={`inline-flex w-28 justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${tint}`}>{label}</span>
                <button disabled={busyId === v.id} onClick={(e) => { e.stopPropagation(); toggle(v) }}
                  className={`w-24 rounded-lg border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${v.status === 'HIDDEN' ? 'border-brand-200 text-brand-700 hover:bg-brand-50' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
                  {busyId === v.id ? '…' : v.status === 'HIDDEN' ? 'Show again' : 'Hide vehicle'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Pagination page={page} totalPages={all ? totalPages : 0} onChange={setPage} />
      <ReasonModal open={!!hideTarget} title={`Hide vehicle ${hideTarget?.name ?? ''}`} hint="The vehicle will disappear from the rental listings and the owner cannot make it visible again themselves. The reason will be sent to the owner."
        confirmText="Hide vehicle" onClose={() => setHideTarget(null)}
        onConfirm={async (r) => { const t = hideTarget!; setHideTarget(null); await apply(t, true, r) }} />
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && all && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
