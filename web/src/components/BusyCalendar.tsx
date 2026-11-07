import { useMemo, useState } from 'react'

interface Busy { from: string; to: string }
interface Props {
  busy: Busy[]
  /** Ngày nhận / trả đang chọn, dạng "yyyy-MM-dd" (rỗng nếu chưa chọn). */
  from: string
  to: string
  onChange: (from: string, to: string) => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const startOf = (k: string) => new Date(`${k}T00:00:00`)
const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/**
 * Lịch chọn ngày thuê: bấm ngày nhận rồi bấm ngày trả.
 * Ngày xe đã kín lịch (có đơn phủ cả ngày) bị tô xám và không chọn được;
 * ngày chỉ bận một phần có chấm vàng (vẫn chọn được, giờ cụ thể do hệ thống kiểm tra).
 */
export default function BusyCalendar({ busy, from, to, onChange }: Props) {
  const today = key(new Date())
  const [month, setMonth] = useState(() => { const d = from ? startOf(from) : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [pending, setPending] = useState<string | null>(null) // đã bấm ngày nhận, đang chờ bấm ngày trả
  const [msg, setMsg] = useState('')

  const periods = useMemo(() => busy.map((b) => ({ a: new Date(b.from).getTime(), b: new Date(b.to).getTime() })), [busy])

  /** 'full' = kín cả ngày, 'part' = bận một phần, '' = trống */
  function state(k: string): 'full' | 'part' | '' {
    const d0 = startOf(k).getTime()
    const d1 = d0 + 86400000
    let part = false
    for (const p of periods) {
      if (p.a <= d0 && p.b >= d1) return 'full'
      if (p.a < d1 && p.b > d0) part = true
    }
    return part ? 'part' : ''
  }
  const blocked = (k: string) => k < today || state(k) === 'full'

  function click(k: string) {
    setMsg('')
    if (blocked(k)) return
    if (!pending) { setPending(k); onChange(k, ''); return }
    if (k < pending) { setPending(k); onChange(k, ''); return }
    // không cho khoảng thuê đi qua ngày đã kín lịch
    for (let d = startOf(pending); key(d) <= k; d.setDate(d.getDate() + 1)) {
      if (state(key(d)) === 'full') { setMsg('Some days in this range are fully booked, please choose another range.'); setPending(k); onChange(k, ''); return }
    }
    onChange(pending, k)
    setPending(null)
  }

  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7 // thứ Hai là cột đầu
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => key(new Date(month.getFullYear(), month.getMonth(), i + 1)))]
  const lo = pending ?? from
  const hi = pending ? '' : to

  return (
    <div className="rounded-xl border bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded px-2 py-1 text-slate-600 hover:bg-white" aria-label="Last month">‹</button>
        <span className="text-sm font-semibold text-brand-900">Month {month.getMonth() + 1}/{month.getFullYear()}</span>
        <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded px-2 py-1 text-slate-600 hover:bg-white" aria-label="Next month">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {WEEK.map((w) => <div key={w} className="py-1 font-medium text-slate-500">{w}</div>)}
        {cells.map((k, i) => {
          if (!k) return <div key={i} />
          const st = state(k)
          const off = blocked(k)
          const inRange = !!lo && (hi ? k >= lo && k <= hi : k === lo)
          const edge = k === lo || k === hi
          return (
            <button key={k} type="button" disabled={off} onClick={() => click(k)}
              title={st === 'full' ? 'Fully booked' : st === 'part' ? 'Part of the day is already booked' : undefined}
              className={`relative aspect-square rounded-lg text-sm transition ${
                off ? 'cursor-not-allowed bg-slate-200 text-slate-400 line-through'
                  : edge ? 'bg-brand-600 font-bold text-white'
                  : inRange ? 'bg-brand-100 text-brand-900'
                  : 'bg-white text-slate-800 hover:bg-brand-50'}`}>
              {Number(k.slice(8))}
              {st === 'part' && !off && <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-amber-500" />}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        <span className="mr-3"><span className="mr-1 inline-block h-2.5 w-2.5 rounded bg-slate-200 align-middle" />Fully booked</span>
        <span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" />Partly booked</span>
      </p>
      {pending && <p className="mt-1 text-xs text-brand-700">Pickup date selected, now tap the return date.</p>}
      {msg && <p className="mt-1 text-xs text-red-600">{msg}</p>}
    </div>
  )
}
