import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Booking, BookingAction, Earnings, bookingAction, getEarnings, incomingBookings, ownerActions, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const FILTERS = ['ALL', 'PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED']

/** Chủ xe: đơn gửi tới xe của mình, chấp nhận / từ chối / giao xe / hoàn thành. */
export default function OwnerBookings({ unread }: { unread?: Set<string> }) {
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
      const r = window.prompt('Lý do từ chối (không bắt buộc):')
      if (r === null) return
      note = r
    }
    setBusyId(b.id)
    try {
      const nb = await bookingAction(b.id, action, note)
      setItems((cur) => (cur ?? []).map((x) => (x.id === nb.id ? nb : x)))
      setMsg('Đã cập nhật đơn')
    } catch (e) { setErr(errorMessage(e)) } finally { setBusyId('') }
  }

  const shown = filter === 'ALL' ? items : items!.filter((b) => b.status === filter)
  return (
    <div>
      {earn && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border bg-white p-4"><p className="text-sm text-slate-500">Khách đã thanh toán ({earn.paymentCount} giao dịch)</p><p className="text-xl font-extrabold text-brand-900">{vnd(earn.totalPaid)}</p></div>
          <div className="rounded-2xl border bg-white p-4"><p className="text-sm text-slate-500">Hoa hồng nền tảng 10%</p><p className="text-xl font-extrabold text-slate-700">{vnd(earn.totalCommission)}</p></div>
          <div className="rounded-2xl border border-road-500 bg-white p-4"><p className="text-sm text-slate-500">Bạn thực nhận</p><p className="text-xl font-extrabold text-brand-900">{vnd(earn.totalPayout)}</p></div>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-4 py-1.5 text-sm ${filter === f ? 'border-road-500 bg-road-500 font-semibold text-brand-900' : 'bg-white text-slate-600'}`}>
            {f === 'ALL' ? 'Tất cả' : statusLabel[f]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="text-slate-600">Chưa có đơn nào.</p> : (
        <ul className="space-y-3">
          {shown.map((b) => (
            <li key={b.id} className={`rounded-2xl border p-4 ${unread?.has(b.id) ? 'border-road-500 bg-amber-50 ring-2 ring-road-500/40' : 'bg-white'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link to={`/bookings/${b.id}`} className="font-bold text-brand-900 hover:underline">{b.vehicleName}</Link>{unread?.has(b.id) && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">Mới</span>}
                  <p className="text-sm text-slate-600">Khách: {b.customerName ?? '—'}</p>
                  <p className="text-sm text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)} · {b.totalDays} ngày</p>
                </div>
                <div className="text-right"><p className="font-bold">{vnd(b.totalAmount)}</p><Badge status={b.status} label={statusLabel[b.status] ?? b.status} /></div>
              </div>
              {(ownerActions[b.status] ?? []).length > 0 && (
                <div className="mt-3 flex gap-2">
                  {ownerActions[b.status].map((a) => (
                    <Button key={a.action} variant={a.danger ? 'danger' : 'primary'} loading={busyId === b.id} onClick={() => act(b, a.action)}>{a.label}</Button>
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
