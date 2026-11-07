import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AdminVehicle, PageOf, listAdminVehicles, setVehicleStatus } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { vnd } from '../../components/CarCard'
import ReasonModal from '../../components/ReasonModal'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

const TABS = [{ v: '', t: 'All' }, { v: 'ACTIVE', t: 'Being rented' }, { v: 'INACTIVE', t: 'Suspended' }, { v: 'MAINTENANCE', t: 'Maintenance' }, { v: 'HIDDEN', t: 'Hidden' }]
const LABEL: Record<string, [string, string]> = {
  ACTIVE: ['Being rented', 'bg-emerald-50 text-emerald-700'],
  INACTIVE: ['Suspended', 'bg-slate-100 text-slate-600'],
  MAINTENANCE: ['Maintenance', 'bg-amber-50 text-amber-700'],
  HIDDEN: ['Hidden', 'bg-red-50 text-red-700'],
}

/** Admin: xem toàn bộ xe và chủ xe, ẩn xe vi phạm hoặc cho hiện lại. */
export default function AdminVehicles() {
  const nav = useNavigate()
  const [data, setData] = useState<PageOf<AdminVehicle> | null>(null)
  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState('')
  const [hideTarget, setHideTarget] = useState<AdminVehicle | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    listAdminVehicles({ q: appliedQ, status, page }).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [appliedQ, status, page])

  function submit(e: FormEvent) { e.preventDefault(); setPage(0); setAppliedQ(q.trim()) }

  async function apply(v: AdminVehicle, hide: boolean, reason?: string) {
    setBusyId(v.id)
    try {
      const nv = await setVehicleStatus(v.id, hide ? 'HIDDEN' : 'ACTIVE', reason)
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === nv.id ? nv : x)) })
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
          <p className="text-sm text-slate-500">{data ? `${data.totalItems} xe` : 'Loading…'}</p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {TABS.map((t) => (
            <button key={t.v} onClick={() => { setStatus(t.v); setPage(0) }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${status === t.v ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900'}`}>{t.t}</button>
          ))}
        </div>
      </div>
      <form onSubmit={submit} className="mb-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by vehicle name, license plate, owner name… (press Enter)"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
      </form>

      {!data ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : data.items.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-slate-500">No matching vehicles.</div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
          {data.items.map((v) => {
            const [label, tint] = LABEL[v.status] ?? [v.status, 'bg-slate-100 text-slate-600']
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
      <Pagination page={data?.page ?? 0} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      <ReasonModal open={!!hideTarget} title={`Hide vehicle ${hideTarget?.name ?? ''}`} hint="The vehicle will disappear from the rental listings and the owner cannot make it visible again themselves. The reason will be sent to the owner."
        confirmText="Hide vehicle" onClose={() => setHideTarget(null)}
        onConfirm={async (r) => { const t = hideTarget!; setHideTarget(null); await apply(t, true, r) }} />
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && data && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
