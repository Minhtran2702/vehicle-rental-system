import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Booking, BookingAction, Earnings, bookingAction, getEarnings, incomingBookings, ownerActionsFor, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const FILTERS = ['ALL', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED']

/** Chủ xe: các đơn đã thanh toán của xe mình. Chủ xe chỉ giao xe (đơn tự hoàn thành khi tới giờ trả). */
export default function OwnerBookings() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Booking[] | null>(null)
  const [filter, setFilter] = useState('ALL')
  const [busyId, setBusyId] = useState('')
  const [earn, setEarn] = useState<Earnings | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    incomingBookings().then(setItems).catch((e) => setErr(errorMessage(e)))
    getEarnings().then(setEarn).catch(() => {})
  }, [])
  if (!items) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  async function act(b: Booking, action: BookingAction) {
    let note: string | undefined
    if (action === 'reject') {
      const r = window.prompt('Reason for rejection (optional):')
      if (r === null) return
      note = r
    }
    setBusyId(b.id)
    try {
      const nb = await bookingAction(b.id, action, note)
      setItems((cur) => (cur ?? []).map((x) => (x.id === nb.id ? nb : x)))
      setMsg('Booking updated')
    } catch (e) { setErr(errorMessage(e)) } finally { setBusyId('') }
  }

  const shown = filter === 'ALL' ? items : items!.filter((b) => b.status === filter)
  return (
    <div>
      {earn && (
        <div className={`mb-5 grid gap-3 ${earn.totalCouponCover > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
          <div className="rounded-2xl border bg-white p-4"><p className="text-sm text-slate-500">Customer paid ({earn.paymentCount} transactions)</p><p className="text-xl font-extrabold text-brand-900">{vnd(earn.totalPaid)}</p></div>
          {earn.totalCouponCover > 0 && <div className="rounded-2xl border bg-white p-4"><p className="text-sm text-slate-500">Coupons paid by the platform</p><p className="text-xl font-extrabold text-purple-700">+ {vnd(earn.totalCouponCover)}</p></div>}
          <div className="rounded-2xl border bg-white p-4"><p className="text-sm text-slate-500">10% platform commission</p><p className="text-xl font-extrabold text-slate-700">{vnd(earn.totalCommission)}</p></div>
          <div className="rounded-2xl border border-road-500 bg-white p-4"><p className="text-sm text-slate-500">You receive</p><p className="text-xl font-extrabold text-brand-900">{vnd(earn.totalPayout)}</p></div>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-4 py-1.5 text-sm ${filter === f ? 'border-road-500 bg-road-500 font-semibold text-brand-900' : 'bg-white text-slate-600'}`}>
            {f === 'ALL' ? 'All' : statusLabel[f]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="text-slate-600">No bookings yet.</p> : (
        <ul className="space-y-3">
          {shown.map((b) => (
            <li key={b.id} onClick={() => navigate(`/bookings/${b.id}`)} className="cursor-pointer rounded-2xl border bg-white p-4 transition hover:-translate-y-0.5 hover:border-road-500 hover:shadow">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-brand-900">{b.vehicleName}</p>
                  <p className="text-sm text-slate-600">Customer: {b.customerName ?? '—'}</p>
                  <p className="text-sm text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)} · {b.totalDays} days</p>
                </div>
                <div className="text-right"><p className="font-bold">{vnd(b.totalAmount)}</p><Badge status={b.status} label={statusLabel[b.status] ?? b.status} /></div>
              </div>
              {ownerActionsFor(b).length > 0 && (
                <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                  {ownerActionsFor(b).map((a) => (
                    <Button key={a.action} variant={a.danger ? 'danger' : 'primary'} loading={busyId === b.id} disabled={a.disabled} onClick={() => act(b, a.action)}>{a.label}</Button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
