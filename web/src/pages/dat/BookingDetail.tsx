import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Booking, CancelPreview, PayMethod, Payment, bookingPayments, cancelBooking, cancelPreview, getBooking, listPayMethods, payBooking, statusLabel } from '../../api/dat'
import { markBookingRead } from '../../api/notify'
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
  useEffect(() => {
    if (!id) return
    markBookingRead(id).then(() => window.dispatchEvent(new Event('vrs-notifications-changed'))).catch(() => {})
    getBooking(id).then(setB).catch((e) => setErr(errorMessage(e)))
    bookingPayments(id).then(setPays).catch(() => {})
    listPayMethods().then((m) => { setMethods(m); if (m[0]) setMethod(m[0].code) }).catch(() => {})
  }, [id])
  if (!b) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  const paid = pays.some((p) => p.status === 'PAID')
  const canPay = user?.id === b.customerId && ['CONFIRMED', 'IN_PROGRESS'].includes(b.status) && !paid

  async function pay() {
    if (!id) return
    setPaying(true)
    try { await payBooking(id, method); setPays(await bookingPayments(id)); setMsg('Thanh toán thành công') }
    catch (e) { setErr(errorMessage(e)) } finally { setPaying(false) }
  }

  const canCancel = ['PENDING', 'CONFIRMED'].includes(b.status)

  async function openCancel() {
    if (!id) return
    try { setCancelInfo(await cancelPreview(id)) } catch (e) { setErr(errorMessage(e)) }
  }
  async function doCancel() {
    if (!id) return
    setCancelling(true)
    try { setB(await cancelBooking(id)); setPays(await bookingPayments(id)); setCancelInfo(null); setMsg('Đã huỷ đơn') }
    catch (e) { setErr(errorMessage(e)) } finally { setCancelling(false) }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/bookings" className="text-sm text-brand-600 hover:underline">← Đơn của tôi</Link>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-brand-900">{b.vehicleName}</h1>
        <Badge status={b.status} label={statusLabel[b.status] ?? b.status} />
      </div>
      <section className="grid gap-3 rounded-2xl border bg-white p-5 text-sm sm:grid-cols-2">
        <div><p className="text-slate-500">Nhận xe</p><p className="font-medium">{fmtTime(b.pickupDatetime)}</p><p>{b.pickupLocation}</p></div>
        <div><p className="text-slate-500">Trả xe</p><p className="font-medium">{fmtTime(b.returnDatetime)}</p><p>{b.returnLocation}</p></div>
      </section>
      <section className="space-y-2 rounded-2xl border bg-white p-5 text-sm">
        <Line k={`Tiền thuê (${b.totalDays} ngày)`} v={vnd(b.subtotal)} />
        {b.discount > 0 && <Line k={`Giảm giá${b.couponCode ? ` (${b.couponCode})` : ''}`} v={`− ${vnd(b.discount)}`} />}
        <Line k="Thuế VAT 10%" v={vnd(b.tax)} />
        <div className="border-t pt-2 text-base font-bold text-brand-900"><Line k="Tổng tiền thuê" v={vnd(b.totalAmount)} /></div>
        {b.securityDeposit != null && <p className="text-xs text-slate-500">Tiền cọc {vnd(b.securityDeposit)} chủ xe thu riêng.</p>}
      </section>
      <section className="space-y-3 rounded-2xl border bg-white p-5 text-sm">
        <h2 className="font-bold text-brand-900">Thanh toán</h2>
        {pays.length === 0 && !canPay && <p className="text-slate-500">{b.status === 'PENDING' ? 'Chờ chủ xe chấp nhận đơn rồi mới thanh toán được.' : 'Chưa có thanh toán.'}</p>}
        {pays.map((p) => (
          <div key={p.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 p-3">
            <div><p className="font-medium">{p.methodName} · {vnd(p.amount)}</p><p className="text-xs text-slate-500">Mã giao dịch {p.transactionRef}</p></div>
            <div className="text-right"><Badge status={p.status} label={p.status === 'PAID' ? 'Đã thanh toán' : p.status === 'REFUNDED' ? 'Đã hoàn tiền' : p.status} />
              {p.refundAmount > 0 && <p className="mt-1 text-xs text-purple-700">Hoàn {vnd(p.refundAmount)}</p>}
              {user?.id !== b.customerId && <p className="mt-1 text-xs text-slate-500">Hoa hồng 10%: {vnd(p.commission)} · Chủ xe nhận {vnd(p.ownerPayout)}</p>}</div>
          </div>
        ))}
        {pays.length > 0 && <Link to={`/bookings/${b.id}/receipt`} className="inline-block text-sm font-medium text-brand-600 underline">Xem / in biên lai</Link>}
        {canPay && (
          <div className="flex flex-wrap items-end gap-3">
            <label className="block"><span className="mb-1 block font-medium text-slate-700">Phương thức</span>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2">
                {methods.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
              </select></label>
            <Button loading={paying} onClick={pay}>Thanh toán {vnd(b.totalAmount)}</Button>
          </div>
        )}
      </section>
      {canCancel && (
        <section className="rounded-2xl border border-red-200 bg-white p-5 text-sm">
          {!cancelInfo ? (
            <div className="flex items-center justify-between gap-3"><p className="text-slate-600">Cần đổi kế hoạch? Bạn có thể huỷ đơn này.</p><Button variant="danger" onClick={openCancel}>Huỷ đơn</Button></div>
          ) : (
            <div className="space-y-3">
              <p className="font-semibold text-red-700">Xác nhận huỷ đơn</p>
              <p className="text-slate-600">{cancelInfo.policy}</p>
              <p>{cancelInfo.paid ? <>Đơn đã thanh toán {vnd(cancelInfo.paidAmount)}. Nếu huỷ bây giờ, bạn được hoàn <b>{vnd(cancelInfo.refundAmount)}</b> ({cancelInfo.refundPercent}%).</> : 'Đơn chưa thanh toán nên không mất phí.'}</p>
              <div className="flex gap-2"><Button variant="danger" loading={cancelling} onClick={doCancel}>Xác nhận huỷ</Button><Button variant="secondary" onClick={() => setCancelInfo(null)}>Giữ đơn</Button></div>
            </div>
          )}
        </section>
      )}
      <section className="rounded-2xl border bg-white p-5">
        <h2 className="mb-3 font-bold text-brand-900">Lịch sử trạng thái</h2>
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
