import { FormEvent, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { VehicleCard, listBrands, listCategories, searchVehicles, Paged } from '../../api/vehicles'
import { errorMessage } from '../../api/client'
import LocationSelect from '../../components/LocationSelect'
import CarCard from '../../components/CarCard'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'

const SORTS = [
  { v: 'newest', t: 'Newest' },
  { v: 'price_asc', t: 'Price: low to high' },
  { v: 'price_desc', t: 'Price: high to low' },
  { v: 'rating', t: 'Top rated' },
]
const FILTER_KEYS = ['q', 'location', 'category', 'brand', 'minPrice', 'maxPrice', 'seats', 'transmission', 'fuelType', 'from', 'to'] as const
const sel = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm'

/** Tìm xe, lọc, sắp xếp: bộ lọc nằm bên trái, mọi điều kiện lưu trên địa chỉ trang nên gửi link cho người khác vẫn ra đúng kết quả. */
export default function Vehicles() {
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState<Record<string, string>>({})
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([])
  const [cats, setCats] = useState<{ id: number; name: string }[]>([])
  const [data, setData] = useState<Paged<VehicleCard> | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [openFilter, setOpenFilter] = useState(false)
  const filterScroll = useRef<HTMLDivElement>(null)

  // Kéo trang thì phần ô lọc bên trái cuộn theo, kéo tới cuối trang là thấy nút Apply
  useEffect(() => {
    const sync = () => {
      const el = filterScroll.current
      if (!el) return
      const pageMax = document.documentElement.scrollHeight - window.innerHeight
      const ratio = pageMax > 0 ? Math.min(1, Math.max(0, window.scrollY / pageMax)) : 0
      el.scrollTop = ratio * (el.scrollHeight - el.clientHeight)
    }
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    sync()
    return () => { window.removeEventListener('scroll', sync); window.removeEventListener('resize', sync) }
  }, [])

  const page = Number(params.get('page') ?? 0)
  const sort = params.get('sort') ?? 'newest'

  useEffect(() => { listBrands().then(setBrands).catch(() => {}); listCategories().then(setCats).catch(() => {}) }, [])

  // Địa chỉ trang đổi (bấm lọc, đổi trang, bấm link ở trang chủ) thì đồng bộ ô nhập và tải lại danh sách
  useEffect(() => {
    const f: Record<string, string> = {}
    FILTER_KEYS.forEach((k) => { f[k] = params.get(k) ?? '' })
    setForm(f)
    setLoading(true); setErr('')
    let alive = true
    searchVehicles({ ...f, sort, page, size: 12 })
      .then((d) => { if (alive) setData(d) })
      .catch((e) => { if (alive) setErr(errorMessage(e)) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [params]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  function go(next: Record<string, string>, p = 0) {
    const q = new URLSearchParams()
    Object.entries(next).forEach(([k, v]) => { if (v) q.set(k, v) })
    if (sort !== 'newest') q.set('sort', sort)
    if (p > 0) q.set('page', String(p))
    setParams(q)
  }
  function apply(e?: FormEvent) { e?.preventDefault(); go(form); setOpenFilter(false) }
  function changeSort(v: string) {
    const q = new URLSearchParams(params)
    if (v === 'newest') q.delete('sort'); else q.set('sort', v)
    q.delete('page')
    setParams(q)
  }
  function reset() { setParams(new URLSearchParams()); setOpenFilter(false) }
  function changePage(p: number) {
    const q = new URLSearchParams(params)
    if (p > 0) q.set('page', String(p)); else q.delete('page')
    setParams(q)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const active = FILTER_KEYS.filter((k) => params.get(k)).length
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Find a car</h1>
          <p className="text-sm text-slate-500">{data ? `${data.totalItems} matching vehicles` : ' '}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setOpenFilter((o) => !o)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium lg:hidden">
            Filters{active > 0 ? ` (${active})` : ''}
          </button>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <span className="hidden sm:inline">Sort</span>
            <select value={sort} onChange={(e) => changeSort(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              {SORTS.map((s) => <option key={s.v} value={s.v}>{s.t}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
        {[{ id: 0, name: '' }, ...cats.filter((c) => c.name !== 'Motorbike')].map((c) => {
          const on = (params.get('category') ?? '') === c.name
          return (
            <button key={c.id} type="button" onClick={() => { const q = new URLSearchParams(params); if (c.name) q.set('category', c.name); else q.delete('category'); q.delete('page'); setParams(q) }}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-500'}`}>
              {c.name || 'All'}
            </button>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <form onSubmit={apply} className={`${openFilter ? 'flex' : 'hidden'} flex-col self-start overflow-hidden rounded-2xl border bg-white lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100vh-6rem)]`}>
          <div ref={filterScroll} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Pickup location</span>
            <LocationSelect value={form.location ?? ''} onChange={(v) => set('location', v)} className={sel} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Keyword</span>
            <input value={form.q ?? ''} onChange={(e) => set('q', e.target.value)} placeholder="Brand, model, category…" className={sel} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Brand</span>
            <select value={form.brand ?? ''} onChange={(e) => set('brand', e.target.value)} className={sel}>
              <option value="">All</option>{brands.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}</select></label>
          <div className="text-sm"><span className="mb-1 block font-medium text-slate-700">Rental price / day (VND)</span>
            <div className="flex items-center gap-2">
              <input type="number" min={0} step={50000} value={form.minPrice ?? ''} onChange={(e) => set('minPrice', e.target.value)} placeholder="From" className={sel} />
              <span className="text-slate-400">–</span>
              <input type="number" min={0} step={50000} value={form.maxPrice ?? ''} onChange={(e) => set('maxPrice', e.target.value)} placeholder="To" className={sel} />
            </div></div>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Seats</span>
            <select value={form.seats ?? ''} onChange={(e) => set('seats', e.target.value)} className={sel}>
              <option value="">All</option>{[2, 4, 5, 7, 16].map((n) => <option key={n} value={n}>{n} seats</option>)}</select></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Transmission</span>
            <select value={form.transmission ?? ''} onChange={(e) => set('transmission', e.target.value)} className={sel}>
              <option value="">All</option><option value="AUTO">Automatic</option><option value="MANUAL">Manual</option></select></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Fuel</span>
            <select value={form.fuelType ?? ''} onChange={(e) => set('fuelType', e.target.value)} className={sel}>
              <option value="">All</option><option value="GASOLINE">Gasoline</option><option value="DIESEL">Diesel</option><option value="ELECTRIC">Electric</option><option value="HYBRID">Hybrid</option></select></label>
          <div className="text-sm"><span className="mb-1 block font-medium text-slate-700">Rental dates (only available vehicles are shown)</span>
            <div className="space-y-2">
              <input type="date" min={today} value={form.from ?? ''} onChange={(e) => set('from', e.target.value)} className={sel} aria-label="Pickup date" />
              <input type="date" min={form.from || today} value={form.to ?? ''} onChange={(e) => set('to', e.target.value)} className={sel} aria-label="Return date" />
            </div></div>
          </div>
          <div className="flex gap-2 border-t bg-white p-3">
            <button type="submit" className="flex-1 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Apply</button>
            <button type="button" onClick={reset} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Clear</button>
          </div>
        </form>

        <div>
          {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          {loading ? <Spinner /> : data && data.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-white p-10 text-center text-slate-500">
              <p className="font-semibold text-slate-700">No matching vehicles</p>
              <p className="mt-1 text-sm">Try removing some filters or changing the rental dates.</p>
              <button onClick={reset} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Clear all filters</button>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{data?.items.map((v) => <CarCard key={v.id} v={v} />)}</div>
              {data && <Pagination page={data.page} totalPages={data.totalPages} onChange={changePage} />}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
