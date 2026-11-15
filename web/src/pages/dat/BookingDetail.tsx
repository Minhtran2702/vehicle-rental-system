import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Booking, BookingAction, CancelPreview, PayMethod, Payment, bookingAction, bookingPayments, cancelBooking, cancelPreview, getBooking, listPayMethods, ownerActionsFor, payBooking, statusLabel } from '../../api/dat'
import { useAuth } from '../../auth/AuthContext'
import Button from '../../components/Button'
import Toast from '../../components/Toast'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

export default function BookingDetail() {
  const { id } = useParams()
  const [b, setB] = useState<Booking | null>(null)
  const [err, setErr] = useState('')
  const { user } = useAuth()
  const [pays, setPays] = useState<Payment[]>([])
  const [methods, setMethods] = useState<PayMethod[]>([])
  const [method, setMethod] = useState('')
  const [paying, setPaying] = useState(false)
  const [msg, setMsg] = useState('')
  const [cancelInfo, setCancelInfo] = useState<CancelPreview | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [acting, setActing] = useState(false)
  useEffect(() => {
    if (!id) return
    getBooking(id).then(setB).catch((e) => setErr(errorMessage(e)))
    bookingPayments(id).then(setPays).catch(() => {})
    listPayMethods().then((m) => { setMethods(m); if (m[0]) setMethod(m[0].code) }).catch(() => {})
  }, [id])
  // Vừa bấm "Continue to payment": cuộn thẳng tới phần thanh toán
  useEffect(() => {
    if (b?.status === 'AWAITING_PAYMENT') document.getElementById('payment')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [b?.status])
  if (!b) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  const paid = pays.some((p) => p.status === 'PAID')
  const canPay = user?.id === b.customerId && ['AWAITING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS'].includes(b.status) && !paid

  async function pay() {
    if (!id) return
    setPaying(true)
    try { await payBooking(id, method); setPays(await bookingPayments(id)); setB(await getBooking(id)); setMsg('Payment successful, your booking is confirmed') }
    catch (e) { setErr(errorMessage(e)) } finally { setPaying(false) }
  }

  // Khách (người đặt) được huỷ đơn; chủ xe thì thấy nút chấp nhận / từ chối / giao xe / hoàn thành
  const isCustomer = user?.id === b.customerId
  const isAdmin = user?.role === 'ADMIN'
  const canCancel = isCustomer && ['AWAITING_PAYMENT', 'PENDING', 'CONFIRMED'].includes(b.status)
  const actions = !isCustomer && !isAdmin ? ownerActionsFor(b) : []

  async function act(action: BookingAction) {
    if (!id) return
    let note: string | undefined
    if (action === 'reject') {
      const r = window.prompt('Reason for rejection (optional):')
      if (r === null) return
      note = r
    }
    setActing(true)
    try { setB(await bookingAction(id, action, note)); setPays(await bookingPayments(id)); setMsg('Booking updated') }
    catch (e) { setErr(errorMessage(e)) } finally { setActing(false) }
  }

  async function openCancel() {
    if (!id) return
    try { setCancelInfo(await cancelPreview(id)) } catch (e) { setErr(errorMessage(e)) }
  }
  async function doCancel() {
    if (!id) return
    setCancelling(true)
    try { setB(await cancelBooking(id)); setPays(await bookingPayments(id)); setCancelInfo(null); setMsg('Booking cancelled') }
    catch (e) { setErr(errorMessage(e)) } finally { setCancelling(false) }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/bookings" className="text-sm font-medium text-brand-600 hover:underline">← My bookings</Link>
      <header className="flex flex-wrap items-center gap-4 rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        {b.imageUrl && <img src={b.imageUrl} alt={b.vehicleName} className="h-20 w-32 rounded-xl object-cover sm:h-24 sm:w-40" />}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Booking #{b.id.slice(0, 8).toUpperCase()} · Placed at {fmtTime(b.createdAt)}</p>
          <h1 className="mt-1 truncate text-2xl font-extrabold text-brand-900 sm:text-3xl">{b.vehicleName}</h1>
          <p className="mt-1 text-sm text-slate-600">Rent {b.totalDays} days · {vnd(b.totalAmount)}</p>
        </div>
        <Badge status={b.status} label={statusLabel[b.status] ?? b.status} />
      </header>

      <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <h2 className="border-b bg-slate-50 px-5 py-3 text-sm font-bold uppercase tracking-wide text-brand-900">Pickup / return schedule</h2>
        <div className="grid sm:grid-cols-2">
          <div className="border-b p-5 sm:border-b-0 sm:border-r">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">● Pickup</span>
            <p className="mt-3 text-2xl font-extrabold text-brand-900">{timeOf(b.pickupDatetime)}</p>
            <p className="text-base font-semibold text-slate-700">{dateOf(b.pickupDatetime)}</p>
            <p className="mt-2 flex gap-1.5 text-sm text-slate-600"><span>📍</span><span>{b.pickupLocation || 'No location yet'}</span></p>
          </div>
          <div className="p-5">
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">● Return</span>
            <p className="mt-3 text-2xl font-extrabold text-brand-900">{timeOf(b.returnDatetime)}</p>
            <p className="text-base font-semibold text-slate-700">{dateOf(b.returnDatetime)}</p>
            <p className="mt-2 flex gap-1.5 text-sm text-slate-600"><span>📍</span><span>{b.returnLocation || 'No location yet'}</span></p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Person title="Customer" name={b.customerName} phone={b.customerPhone} />
        <Person title="Owner" name={b.ownerName} phone={b.ownerPhone} />
      </section>

      <section className="space-y-2 rounded-2xl border bg-white p-5 text-sm shadow-sm">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-brand-900">Costs</h2>
        <Line k={`Rental fee (${b.totalDays} days)`} v={vnd(b.subtotal)} />
        {b.discount > 0 && <Line k={`Discount${b.couponCode ? ` (${b.couponCode})` : ''}`} v={`− ${vnd(b.discount)}`} />}
        <Line k="VAT 10%" v={vnd(b.tax)} />
        <div className="border-t pt-3 text-lg font-extrabold text-brand-900"><Line k="Total rental fee" v={vnd(b.totalAmount)} /></div>
      </section>
      <section id="payment" className="space-y-3 rounded-2xl border bg-white p-5 text-sm shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-900">Payment</h2>
        {b.status === 'AWAITING_PAYMENT' && canPay && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Choose a payment method and pay to confirm your booking. Unpaid bookings are cancelled automatically after 15 minutes.</p>}
        {pays.length === 0 && !canPay && <p className="text-slate-500">No payment yet.</p>}
        {pays.map((p) => (
          <div key={p.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 p-3">
            <div><p className="font-medium">{p.methodName} · {vnd(p.amount)}</p><p className="text-xs text-slate-500">Transaction ID {p.transactionRef}</p></div>
            <div className="text-right"><Badge status={p.status} label={p.status === 'PAID' ? 'Paid' : p.status === 'REFUNDED' ? 'Refunded' : p.status} />
              {p.refundAmount > 0 && <p className="mt-1 text-xs text-purple-700">Refund {vnd(p.refundAmount)}</p>}
              {user?.id !== b.customerId && (
                <div className="mt-1 space-y-0.5 text-xs text-slate-500">
                  <p>10% commission: {vnd(p.commission)}</p>
                  {p.couponCover > 0 && <p className="text-purple-700">Coupon paid by the platform: − {vnd(p.couponCover)}</p>}
                  <p>Owner receives {vnd(p.ownerPayout)}{p.couponCover > 0 ? ' (the coupon does not reduce it)' : ''}</p>
                </div>
              )}</div>
          </div>
        ))}
        {pays.length > 0 && <Link to={`/bookings/${b.id}/receipt`} className="inline-block text-sm font-medium text-brand-600 underline">View / print receipt</Link>}
        {canPay && (
          <div className="flex flex-wrap items-end gap-3">
            <label className="block"><span className="mb-1 block font-medium text-slate-700">Method</span>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2">
                {methods.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
              </select></label>
            <Button loading={paying} onClick={pay}>Payment {vnd(b.totalAmount)}</Button>
          </div>
        )}
      </section>
      {actions.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-road-500 bg-white p-5 text-sm">
          <p className="text-slate-600">The customer has paid. Hand over the vehicle at pickup time to start the trip.</p>
          <div className="flex gap-2">
            {actions.map((a) => (
              <Button key={a.action} variant={a.danger ? 'danger' : 'primary'} loading={acting} disabled={a.disabled} onClick={() => act(a.action)}>{a.label}</Button>
            ))}
          </div>
        </section>
      )}
      {isAdmin && ['AWAITING_PAYMENT', 'CONFIRMED'].includes(b.status) && <p className="rounded-2xl border bg-white p-5 text-sm text-slate-600">View only: handing over and cancelling are done by the customer or the vehicle owner.</p>}
      {b.status === 'IN_PROGRESS' && (
        <p className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
          {isCustomer ? 'Your trip is in progress. ' : 'The vehicle is rented out. '}The booking completes automatically when the return time is reached ({fmtTime(b.returnDatetime)}).
        </p>
      )}
      {canCancel && (
        <section className="rounded-2xl border border-red-200 bg-white p-5 text-sm">
          {!cancelInfo ? (
            <div className="flex items-center justify-between gap-3"><p className="text-slate-600">Need to change plans? You can cancel this booking.</p><Button variant="danger" onClick={openCancel}>Cancel booking</Button></div>
          ) : (
            <div className="space-y-3">
              <p className="font-semibold text-red-700">Confirm cancellation</p>
              <p className="text-slate-600">{cancelInfo.policy}</p>
              <p>{cancelInfo.paid ? <>Booking has been paid {vnd(cancelInfo.paidAmount)}. If you cancel now, you will be refunded <b>{vnd(cancelInfo.refundAmount)}</b> ({cancelInfo.refundPercent}%).</> : 'The booking is unpaid, so there is no charge.'}</p>
              <div className="flex gap-2"><Button variant="danger" loading={cancelling} onClick={doCancel}>Confirm cancellation</Button><Button variant="secondary" onClick={() => setCancelInfo(null)}>Keep booking</Button></div>
            </div>
          )}
        </section>
      )}
      <section className="rounded-2xl border bg-white p-5">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-900">Status history</h2>
        <ol className="space-y-2 border-l-2 border-road-500 pl-4 text-sm">
          {b.history.map((h, i) => (
            <li key={i}><span className="font-medium">{statusLabel[h.status] ?? h.status}</span> <span className="text-slate-500">· {fmtTime(h.at)}</span>{h.note && <p className="text-slate-600">{h.note}</p>}</li>
          ))}
        </ol>
      </section>
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
    </div>
  )
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-3"><span>{k}</span><span>{v}</span></div>
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const dateOf = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })

function Person({ title, name, phone }: { title: string; name: string | null; phone: string | null }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">{(name || '?').trim().charAt(0).toUpperCase()}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
        <p className="truncate text-base font-bold text-brand-900">{name || 'Not updated'}</p>
        {phone ? <a href={`tel:${phone}`} className="text-sm font-semibold text-brand-600 hover:underline">📞 {phone}</a> : <p className="text-sm text-slate-500">📞 No phone number</p>}
      </div>
    </div>
  )
}
