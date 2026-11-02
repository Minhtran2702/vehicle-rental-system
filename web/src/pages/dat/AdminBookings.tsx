import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Booking, adminBookings, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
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

  useEffect(() => {
    setData(null)
    adminBookings(status, page).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [status, page])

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
      {err && <p className="mb-3 text-red-600">{err}</p>}
      {!data ? <Spinner /> : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Xe</th><th className="p-3">Khách</th><th className="p-3">Thời gian</th><th className="p-3">Tổng tiền</th><th className="p-3">Trạng thái</th></tr></thead>
            <tbody>
              {data.items.map((b) => (
                <tr key={b.id} className="border-t hover:bg-slate-50">
                  <td className="p-3"><Link to={`/bookings/${b.id}`} className="font-medium text-brand-700 hover:underline">{b.vehicleName}</Link></td>
                  <td className="p-3">{b.customerName ?? '—'}</td>
                  <td className="p-3 text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)}</td>
                  <td className="p-3 font-medium">{vnd(b.totalAmount)}</td>
                  <td className="p-3"><Badge status={b.status} label={statusLabel[b.status] ?? b.status} /></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">Không có đơn nào.</td></tr>}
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
    </div>
  )
}
