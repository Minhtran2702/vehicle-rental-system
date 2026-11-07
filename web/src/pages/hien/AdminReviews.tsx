import { FormEvent, useEffect, useState } from 'react'
import { AdminReview, PageOf, listAdminReviews, setReviewHidden } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { useNavigate } from 'react-router-dom'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import StarRating from '../../components/StarRating'
import Toast from '../../components/Toast'

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB')
const TABS = [{ v: '', t: 'All' }, { v: 'false', t: 'Visible' }, { v: 'true', t: 'Hidden' }]

/** Admin: xem mọi đánh giá, tìm theo khách / xe / nội dung, lọc theo số sao, ẩn hoặc hiện lại đánh giá vi phạm. */
export default function AdminReviews() {
  const nav = useNavigate()
  const [data, setData] = useState<PageOf<AdminReview> | null>(null)
  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('')
  const [rating, setRating] = useState(0)
  const [hidden, setHidden] = useState('')
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    listAdminReviews({ q: appliedQ, rating, hidden, page }).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [appliedQ, rating, hidden, page])

  function submit(e: FormEvent) { e.preventDefault(); setPage(0); setAppliedQ(q.trim()) }

  async function toggle(r: AdminReview) {
    const hide = !r.hidden
    if (hide && !window.confirm('Hide this review? It will no longer be shown publicly and will not count toward the vehicle\'s average rating.')) return
    setBusyId(r.id)
    try {
      const nr = await setReviewHidden(r.id, hide)
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === nr.id ? nr : x)) })
      setMsg(hide ? 'Review hidden' : 'Review shown again')
    } catch (x) { setErr(errorMessage(x)) } finally { setBusyId('') }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Reviews</h1>
          <p className="text-sm text-slate-500">{data ? `${data.totalItems} reviews` : 'Loading…'}</p>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {TABS.map((t) => (
            <button key={t.v} onClick={() => { setHidden(t.v); setPage(0) }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${hidden === t.v ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900'}`}>{t.t}</button>
          ))}
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <form onSubmit={submit} className="min-w-64 flex-1">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by customer, vehicle, content… (press Enter)"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
        </form>
        <select value={rating} onChange={(e) => { setRating(Number(e.target.value)); setPage(0) }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm shadow-sm">
          <option value={0}>All ratings</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} sao</option>)}
        </select>
      </div>

      {!data ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : data.items.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-slate-500">No matching reviews.</div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
          {data.items.map((r) => (
            <li key={r.id} onClick={() => nav(`/vehicles/${r.vehicleId}#reviews`)} className={`flex cursor-pointer flex-wrap items-start gap-4 px-5 py-4 transition hover:bg-slate-50 ${r.hidden ? 'bg-slate-50' : ''}`}>
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex flex-wrap items-center gap-2">
                  <StarRating value={r.rating} size="text-base" />
                  <span className="font-semibold text-brand-900">{r.vehicleName}</span>
                  {r.hidden && <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-700">Hidden</span>}
                </div>
                <p className={`mt-1 text-sm ${r.hidden ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{r.comment || <i className="text-slate-400">(no comment)</i>}</p>
                <p className="mt-1 text-xs text-slate-500">{r.customerName} · {day(r.createdAt)}</p>
              </div>
              <button disabled={busyId === r.id} onClick={(e) => { e.stopPropagation(); toggle(r) }}
                className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${r.hidden ? 'border-brand-200 text-brand-700 hover:bg-brand-50' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
                {busyId === r.id ? '…' : r.hidden ? 'Show again' : 'Hide'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={data?.page ?? 0} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && data && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
