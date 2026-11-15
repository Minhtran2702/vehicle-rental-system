import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Availability, Quote, checkAvailability, createBooking, getQuote } from '../../api/dat'
import { errorMessage } from '../../api/client'
import BusyCalendar from '../../components/BusyCalendar'
import Button from '../../components/Button'
import Toast from '../../components/Toast'
import { vnd } from '../../components/CarCard'

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })

const pad = (n: number) => String(n).padStart(2, '0')
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
/** Giờ nhận mặc định: hôm nay thì giờ tròn kế tiếp (không bị rơi vào quá khứ), ngày khác thì 08:00. */
const defaultTime = (date: string) => {
  if (date !== todayStr()) return '08:00'
  const h = new Date().getHours() + 1
  return h >= 24 ? '23:59' : `${pad(h)}:00`
}
const showDate = (d: string) => d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''

/** Ngày lấy từ lịch phía trên (không sửa tay), ở đây chỉ chọn giờ. */
function TimeField({ label, date, time, min, blocked, onTime }: { label: string; date: string; time: string; min?: string; blocked?: (hhmm: string) => boolean; onTime: (t: string) => void }) {
  const mins = Array.from({ length: 60 }, (_, m) => String(m).padStart(2, '0'))
  const hourBlocked = (h: string) => (!!min && `${h}:59` < min) || (!!blocked && mins.every((m) => blocked(`${h}:${m}`)))
  const minBlocked = (m: string) => !!time && ((!!min && `${time.slice(0, 2)}:${m}` < min) || (!!blocked && blocked(`${time.slice(0, 2)}:${m}`)))
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <p className={`mt-1 font-semibold ${date ? 'text-brand-900' : 'text-slate-400'}`}>{date ? showDate(date) : 'Pick on the calendar'}</p>
      <div className="mt-2 flex items-center gap-2">
        <select disabled={!date} value={time ? time.slice(0, 2) : ''} onChange={(e) => onTime(`${e.target.value}:${time ? time.slice(3, 5) : '00'}`)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100">
          {!time && <option value="">--</option>}
          {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((h) => <option key={h} value={h} disabled={hourBlocked(h)}>{h}</option>)}
        </select>
        <span className="font-semibold text-slate-500">:</span>
        <select disabled={!date} value={time ? time.slice(3, 5) : ''} onChange={(e) => onTime(`${time ? time.slice(0, 2) : '00'}:${e.target.value}`)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100">
          {!time && <option value="">--</option>}
          {mins.map((m) => <option key={m} value={m} disabled={minBlocked(m)}>{m}</option>)}
        </select>
      </div>
    </div>
  )
}

/** Đặt xe: chọn giờ nhận/trả, thấy giá tạm tính ngay, áp mã giảm giá rồi gửi yêu cầu cho chủ xe. */
export default function BookingNew() {
  const { vehicleId } = useParams()
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [pickup, setPickup] = useState('')
  const [dropoff, setDropoff] = useState('')
  const [coupon, setCoupon] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [avail, setAvail] = useState<Availability | null>(null)
  const [quoteErr, setQuoteErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // Lịch bận của xe (xem ngay khi vào trang)
  useEffect(() => { if (vehicleId) checkAvailability(vehicleId).then(setAvail).catch((e) => setErr(errorMessage(e))) }, [vehicleId])

  // Có đủ giờ nhận/trả thì kiểm tra xe trống và tính giá
  useEffect(() => {
    if (!vehicleId || !from || !to) { setQuote(null); return }
    let alive = true
    setQuoteErr('')
    checkAvailability(vehicleId, from, to).then((a) => { if (alive) setAvail(a) }).catch(() => {})
    getQuote({ vehicleId, pickupDatetime: from, returnDatetime: to, couponCode: appliedCoupon })
      .then((q) => { if (alive) setQuote(q) })
      .catch((e) => { if (alive) { setQuote(null); setQuoteErr(errorMessage(e)) } })
    return () => { alive = false }
  }, [vehicleId, from, to, appliedCoupon])

  /** Chọn ngày trên lịch: giữ giờ đã chọn, chưa có giờ thì mặc định nhận 08:00 (hôm nay thì giờ tròn kế tiếp), trả cùng giờ nhận (cùng ngày thì 20:00). */
  function pickDays(f: string, t: string) {
    let ft = from.slice(11, 16) || defaultTime(f)
    if (f === todayStr() && ft < nowTime()) ft = defaultTime(f) // giờ cũ rơi vào quá khứ của hôm nay
    setFrom(`${f}T${ft}`)
    if (!t) { setTo(''); return }
    let rt = to.slice(11, 16) || (t === f ? '20:00' : ft)
    if (t === f && rt <= ft) rt = '23:59'
    setTo(`${t}T${rt}`)
  }

  /** Đổi giờ nhận/trả (ngày giữ theo lịch). Hôm nay thì không cho chọn giờ đã qua. */
  function setTime(which: 'from' | 'to', time: string) {
    if (!time) return
    if (which === 'from') {
      const d = from.slice(0, 10)
      setFrom(`${d}T${d === todayStr() && time < nowTime() ? nowTime() : time}`)
    } else {
      setTo(`${to.slice(0, 10)}T${time}`)
    }
  }

  /** Giờ nằm trong khoảng xe đã có người đặt (cộng trừ 1 giờ nghỉ) thì tô xám, không cho chọn. */
  const HOUR = 3600_000
  const busyList = (avail?.busy ?? []).map((b) => ({ from: new Date(b.from).getTime(), to: new Date(b.to).getTime() }))
  const inBusy = (date: string, hhmm: string) => {
    if (!date) return false
    const t = new Date(`${date}T${hhmm}:00`).getTime()
    return busyList.some((b) => t > b.from - HOUR && t < b.to + HOUR)
  }
  const blockedPickup = (hhmm: string) => inBusy(from.slice(0, 10), hhmm)
  const blockedReturn = (hhmm: string) => {
    const d = to.slice(0, 10)
    if (!d) return false
    if (inBusy(d, hhmm)) return true
    // Trả xe quá giờ bắt đầu của một đơn khác mà mình nhận xe trước đó thì sẽ chồng lên đơn đó
    const t = new Date(`${d}T${hhmm}:00`).getTime()
    const p = from ? new Date(from).getTime() : NaN
    return !isNaN(p) && busyList.some((b) => p < b.to + HOUR && t > b.from - HOUR && p <= b.from)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!vehicleId) return
    setBusy(true); setErr('')
    try {
      const b = await createBooking({ vehicleId, pickupDatetime: from, returnDatetime: to, pickupLocation: pickup, returnLocation: dropoff, couponCode: appliedCoupon })
      navigate(`/bookings/${b.id}`)
    } catch (e2) { setErr(errorMessage(e2)) } finally { setBusy(false) }
  }

  const blocked = avail && !avail.available && from && to
  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-4 text-2xl font-extrabold text-brand-900">Book now</h1>
      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-white p-5">
          <BusyCalendar busy={avail?.busy ?? []} from={from.slice(0, 10)} to={to.slice(0, 10)} onChange={pickDays} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TimeField label="Pickup" date={from.slice(0, 10)} time={from.slice(11, 16)}
              min={from.slice(0, 10) === todayStr() ? nowTime() : undefined} blocked={blockedPickup} onTime={(t) => setTime('from', t)} />
            <TimeField label="Return" date={to.slice(0, 10)} time={to.slice(11, 16)}
              min={to && to.slice(0, 10) === from.slice(0, 10) ? from.slice(11, 16) : undefined} blocked={blockedReturn} onTime={(t) => setTime('to', t)} />
          </div>
          {!from && <p className="-mt-2 text-xs text-slate-500">Choose your pickup and return dates on the calendar, then set the time.</p>}
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Pickup location</span>
            <input value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder="Leave empty = pick up at the owner's location" className={input} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Return location</span>
            <input value={dropoff} onChange={(e) => setDropoff(e.target.value)} placeholder="Leave empty = return at the owner's location" className={input} /></label>
          <div className="flex items-end gap-2">
            <label className="block flex-1 text-sm"><span className="mb-1 block font-medium text-slate-700">Coupons</span>
              <input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} className={input} /></label>
            <Button type="button" variant="secondary" onClick={() => setAppliedCoupon(coupon.trim())}>Apply</Button>
          </div>

          {appliedCoupon && quote?.couponNote && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Coupon not valid: {quote.couponNote}. No discount applied, you can still book at the full price.</p>
          )}
          {appliedCoupon && quote && !quote.couponNote && quote.couponCode && quote.discount > 0 && (
            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Coupon {quote.couponCode} applied.</p>
          )}
          {blocked && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{avail!.reason}</p>}
          {quoteErr && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{quoteErr}</p>}
          <Button type="submit" loading={busy} disabled={!quote || !!blocked} className="w-full !py-3">Continue to payment</Button>
        </form>

        <div className="h-fit space-y-4">
        {avail && avail.busy.length > 0 && (
          <div className="rounded-2xl border bg-white p-5">
            <h2 className="mb-3 font-bold text-brand-900">Booked times</h2>
            <ul className="space-y-2 text-sm text-slate-700">
              {avail.busy.map((b, i) => (
                <li key={i} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                  <span>{fmt(b.from)} → {fmt(b.to)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">Leave at least 1 hour between bookings.</p>
          </div>
        )}
        <aside className="rounded-2xl border bg-white p-5">
          <h2 className="mb-3 font-bold text-brand-900">Estimate</h2>
          {!quote ? <p className="text-sm text-slate-500">Choose pickup and return times to see the price.</p> : (
            <dl className="space-y-2 text-sm">
              <p className="font-semibold">{quote.vehicleName}</p>
              <Row k={`${vnd(quote.pricePerDay)} × ${quote.totalDays} days`} v={vnd(quote.subtotal)} />
              {quote.discount > 0 && <Row k={`Discount (${quote.couponCode})`} v={`− ${vnd(quote.discount)}`} />}
              <Row k="VAT 10%" v={vnd(quote.tax)} />
              <div className="border-t pt-2"><Row k="Total rental fee" v={vnd(quote.totalAmount)} bold /></div>
            </dl>
          )}
        </aside>
        </div>
      </div>
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className={`flex justify-between gap-3 ${bold ? 'text-base font-bold text-brand-900' : ''}`}><dt>{k}</dt><dd>{v}</dd></div>
}
