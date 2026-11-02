import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Booking, BookingAction, CancelPreview, adminBookings, bookingAction, cancelBooking, cancelPreview, ownerActions, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Modal from '../../components/Modal'
import Toast from '../../components/Toast'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const FILTERS = ['', 'PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED']

/** Admin: xem mọi đơn đặt xe, lọc theo trạng thái. Bấm vào đơn để xem chi tiết, đổi trạng thái hoặc huỷ + hoàn tiền. */
export default function AdminBookings() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<{ items: Booking[]; totalPages: number; totalItems: number } | null>(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busyId, setBusyId] = useState('')
  const [cancelFor, setCancelFor] = useState<{ b: Booking; info: CancelPreview } | null>(null)
  const [note, setNote] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    setData(null)
    adminBookings(status, page).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [status, page, reload])

  async function act(b: Booking, action: BookingAction) {
    setBusyId(b.id)
    try { await bookingAction(b.id, action); setMsg('Đã cập nhật đơn'); setReload((n) => n + 1) }
    catch (e) { setErr(errorMessage(e)) } finally { setBusyId('') }
  }
  async function openCancel(b: Booking) {
    setBusyId(b.id)
    try { setCancelFor({ b, info: await cancelPreview(b.id) }); setNote('') }
    catch (e) { setErr(errorMessage(e)) } finally { setBusyId('') }
  }
  async function doCancel() {
    if (!cancelFor) return
    setBusyId(cancelFor.b.id)
    try { await cancelBooking(cancelFor.b.id, note); setCancelFor(null); setMsg('Đã huỷ đơn'); setReload((n) => n + 1) }
    catch (e) { setErr(errorMessage(e)) } finally { setBusyId('') }
  }

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-slate-800">Đơn đặt xe</h1>
      <p className="mb-4 text-sm text-slate-500">{data ? `${data.totalItems} đơn` : ''}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => { setStatus(f); setPage(0) }} className={`rounded-full border px-3 py-1 text-sm ${status === f ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}>
            {f ? statusLabel[f] : 'Tất cả'}
          </button>
        ))}
      </div>
      {!data ? <Spinner /> : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Xe</th><th className="p-3">Khách</th><th className="p-3">Thời gian</th><th className="p-3">Tổng tiền</th><th className="p-3">Trạng thái</th><th className="p-3">Thao tác</th></tr></thead>
            <tbody>
              {data.items.map((b) => (
                <tr key={b.id} className="border-t hover:bg-slate-50">
                  <td className="p-3"><Link to={`/bookings/${b.id}`} className="font-medium text-brand-700 hover:underline">{b.vehicleName}</Link></td>
                  <td className="p-3">{b.customerName ?? '—'}</td>
                  <td className="p-3 text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)}</td>
                  <td className="p-3 font-medium">{vnd(b.totalAmount)}</td>
                  <td className="p-3"><Badge status={b.status} label={statusLabel[b.status] ?? b.status} /></td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(ownerActions[b.status] ?? []).filter((a) => a.action !== 'cancel').map((a) => (
                        <Button key={a.action} variant={a.danger ? 'danger' : 'secondary'} className="!px-3 !py-1" loading={busyId === b.id} onClick={() => act(b, a.action)}>{a.label}</Button>
                      ))}
                      {['PENDING', 'CONFIRMED'].includes(b.status) && (
                        <Button variant="danger" className="!px-3 !py-1" disabled={busyId === b.id} onClick={() => openCancel(b)}>Huỷ + hoàn tiền</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">Không có đơn nào.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</Button>
          <span>Trang {page + 1}/{data.totalPages}</span>
          <Button variant="secondary" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Sau</Button>
        </div>
      )}
      <Modal open={!!cancelFor} title="Huỷ đơn và hoàn tiền" onClose={() => setCancelFor(null)}>
        {cancelFor && (
          <div className="space-y-3 text-sm">
            <p><span className="font-medium">{cancelFor.b.vehicleName}</span> · khách {cancelFor.b.customerName ?? '—'}</p>
            <p className="rounded-lg bg-slate-50 p-3 text-slate-700">
              {cancelFor.info.paid
                ? `Đơn đã thanh toán ${vnd(cancelFor.info.paidAmount)}. Số tiền hoàn lại: ${vnd(cancelFor.info.refundAmount)}.`
                : 'Đơn chưa thanh toán, huỷ không phát sinh hoàn tiền.'}
            </p>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Lý do huỷ (không bắt buộc)" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCancelFor(null)}>Không huỷ</Button>
              <Button variant="danger" loading={busyId === cancelFor.b.id} onClick={doCancel}>Huỷ đơn</Button>
            </div>
          </div>
        )}
      </Modal>
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
