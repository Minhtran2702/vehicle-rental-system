import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Booking, adminBookings, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Toast from '../../components/Toast'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const FILTERS = ['', 'PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED']

/** Admin: chỉ xem đơn đặt xe (lọc trạng thái, tìm theo tên khách / tên xe), không thao tác. */
export default function AdminBookings() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [input, setInput] = useState('')
  const [q, setQ] = useState('')
  const [data, setData] = useState<{ items: Booking[]; totalPages: number; totalItems: number } | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    setData(null)
    adminBookings(status, page, q).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [status, page, q])

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-slate-800">Đơn đặt xe</h1>
      <p className="mb-4 text-sm text-slate-500">{data ? `${data.totalItems} đơn` : ''}</p>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(0); setQ(input) }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tìm theo tên khách hoặc tên xe…" className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <Button type="submit">Tìm</Button>
      </form>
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
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Xe</th><th className="p-3">Khách</th><th className="p-3">Chủ xe</th><th className="p-3">Thời gian</th><th className="p-3">Tổng tiền</th><th className="p-3">Trạng thái</th></tr></thead>
            <tbody>
              {data.items.map((b) => (
                <tr key={b.id} className="border-t hover:bg-slate-50">
                  <td className="p-3"><Link to={`/bookings/${b.id}`} className="font-medium text-brand-700 hover:underline">{b.vehicleName}</Link></td>
                  <td className="p-3">{b.customerName ?? '—'}</td>
                  <td className="p-3">{b.ownerName ?? '—'}</td>
                  <td className="p-3 text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)}</td>
                  <td className="p-3 font-medium">{vnd(b.totalAmount)}</td>
                  <td className="p-3"><Badge status={b.status} label={statusLabel[b.status] ?? b.status} /></td>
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
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
