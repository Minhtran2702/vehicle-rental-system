import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Booking, BookingAction, CancelPreview, PayMethod, Payment, bookingAction, bookingPayments, cancelBooking, cancelPreview, getBooking, listPayMethods, ownerActions, payBooking, statusLabel } from '../../api/dat'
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
  if (!b) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  const paid = pays.some((p) => p.status === 'PAID')
  const canPay = user?.id === b.customerId && ['CONFIRMED', 'IN_PROGRESS'].includes(b.status) && !paid

  async function pay() {
    if (!id) return
    setPaying(true)
    try { await payBooking(id, method); setPays(await bookingPayments(id)); setMsg('Thanh toán thành công') }
    catch (e) { setErr(errorMessage(e)) } finally { setPaying(false) }
  }

  // Khách (người đặt) được huỷ đơn; chủ xe thì thấy nút chấp nhận / từ chối / giao xe / hoàn thành
  const isCustomer = user?.id === b.customerId
  const canCancel = isCustomer && ['PENDING', 'CONFIRMED'].includes(b.status)
  const actions = !isCustomer ? ownerActions[b.status] ?? [] : []

  async function act(action: BookingAction) {
    if (!id) return
    let note: string | undefined
    if (action === 'reject') {
      const r = window.prompt('Lý do từ chối (không bắt buộc):')
      if (r === null) return
      note = r
    }
    setActing(true)
    try { setB(await bookingAction(id, action, note)); setPays(await bookingPayments(id)); setMsg('Đã cập nhật đơn') }
    catch (e) { setErr(errorMessage(e)) } finally { setActing(false) }
  }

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
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/bookings" className="text-sm font-medium text-brand-600 hover:underline">← Đơn của tôi</Link>
      <header className="flex flex-wrap items-center gap-4 rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        {b.imageUrl && <img src={b.imageUrl} alt={b.vehicleName} className="h-20 w-32 rounded-xl object-cover sm:h-24 sm:w-40" />}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Mã đơn #{b.id.slice(0, 8).toUpperCase()} · Đặt lúc {fmtTime(b.createdAt)}</p>
          <h1 className="mt-1 truncate text-2xl font-extrabold text-brand-900 sm:text-3xl">{b.vehicleName}</h1>
          <p className="mt-1 text-sm text-slate-600">Thuê {b.totalDays} ngày · {vnd(b.totalAmount)}</p>
        </div>
        <Badge status={b.status} label={statusLabel[b.status] ?? b.status} />
      </header>

      <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <h2 className="border-b bg-slate-50 px-5 py-3 text-sm font-bold uppercase tracking-wide text-brand-900">Lịch nhận / trả xe</h2>
        <div className="grid sm:grid-cols-2">
          <div className="border-b p-5 sm:border-b-0 sm:border-r">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">● Nhận xe</span>
            <p className="mt-3 text-2xl font-extrabold text-brand-900">{timeOf(b.pickupDatetime)}</p>
            <p className="text-base font-semibold text-slate-700">{dateOf(b.pickupDatetime)}</p>
            <p className="mt-2 flex gap-1.5 text-sm text-slate-600"><span>📍</span><span>{b.pickupLocation || 'Chưa có địa điểm'}</span></p>
          </div>
          <div className="p-5">
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">● Trả xe</span>
            <p className="mt-3 text-2xl font-extrabold text-brand-900">{timeOf(b.returnDatetime)}</p>
            <p className="text-base font-semibold text-slate-700">{dateOf(b.returnDatetime)}</p>
            <p className="mt-2 flex gap-1.5 text-sm text-slate-600"><span>📍</span><span>{b.returnLocation || 'Chưa có địa điểm'}</span></p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Person title="Khách thuê xe" name={b.customerName} phone={b.customerPhone} />
        <Person title="Chủ xe" name={b.ownerName} phone={b.ownerPhone} />
      </section>

      <section className="space-y-2 rounded-2xl border bg-white p-5 text-sm shadow-sm">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-brand-900">Chi phí</h2>
        <Line k={`Tiền thuê (${b.totalDays} ngày)`} v={vnd(b.subtotal)} />
        {b.discount > 0 && <Line k={`Giảm giá${b.couponCode ? ` (${b.couponCode})` : ''}`} v={`− ${vnd(b.discount)}`} />}
        <Line k="Thuế VAT 10%" v={vnd(b.tax)} />
        <div className="border-t pt-3 text-lg font-extrabold text-brand-900"><Line k="Tổng tiền thuê" v={vnd(b.totalAmount)} /></div>
        {b.securityDeposit != null && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Tiền cọc {vnd(b.securityDeposit)} do chủ xe thu riêng, không nằm trong tổng trên.</p>}
      </section>
      <section className="space-y-3 rounded-2xl border bg-white p-5 text-sm shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-900">Thanh toán</h2>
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
      {actions.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-road-500 bg-white p-5 text-sm">
          <p className="text-slate-600">{b.status === 'PENDING' ? 'Khách đang chờ bạn chấp nhận đơn này.' : 'Cập nhật trạng thái đơn.'}</p>
          <div className="flex gap-2">
            {actions.map((a) => (
              <Button key={a.action} variant={a.danger ? 'danger' : 'primary'} loading={acting} onClick={() => act(a.action)}>{a.label}</Button>
            ))}
          </div>
        </section>
      )}
      {!isCustomer && b.status === 'IN_PROGRESS' && (
        <p className="rounded-2xl border bg-white p-5 text-sm text-slate-600">Xe đang cho thuê. Đơn sẽ tự hoàn thành khi đến hạn trả xe ({fmtTime(b.returnDatetime)}).</p>
      )}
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
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-900">Lịch sử trạng thái</h2>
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

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
const dateOf = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })

function Person({ title, name, phone }: { title: string; name: string | null; phone: string | null }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">{(name || '?').trim().charAt(0).toUpperCase()}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
        <p className="truncate text-base font-bold text-brand-900">{name || 'Chưa cập nhật'}</p>
        {phone ? <a href={`tel:${phone}`} className="text-sm font-semibold text-brand-600 hover:underline">📞 {phone}</a> : <p className="text-sm text-slate-500">📞 Chưa có số điện thoại</p>}
      </div>
    </div>
  )
}
