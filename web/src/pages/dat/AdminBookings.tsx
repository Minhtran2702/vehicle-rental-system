import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Booking, adminBookings, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Toast from '../../components/Toast'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const FILTERS = ['', 'AWAITING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED']

/** Admin: xem đơn đặt xe (lọc trạng thái, tìm theo tên khách / tên xe); bấm vào một dòng để xem chi tiết đầy đủ, không thao tác. */
export default function AdminBookings() {
  const nav = useNavigate()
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
      <h1 className="mb-1 text-2xl font-bold text-slate-800">Bookings</h1>
      <p className="mb-4 text-sm text-slate-500">{data ? `${data.totalItems} bookings` : ''}</p>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(0); setQ(input) }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search by customer or vehicle name…" className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <Button type="submit">Search</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => { setStatus(f); setPage(0) }} className={`rounded-full border px-3 py-1 text-sm ${status === f ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}>
            {f ? statusLabel[f] : 'All'}
          </button>
        ))}
      </div>
      {!data ? <Spinner /> : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Vehicle</th><th className="p-3">Customer</th><th className="p-3">Owner</th><th className="p-3">Time</th><th className="p-3">Total</th><th className="p-3">Status</th></tr></thead>
            <tbody>
              {data.items.map((b) => (
                <tr key={b.id} onClick={() => nav(`/bookings/${b.id}`)} className="cursor-pointer border-t hover:bg-slate-50">
                  <td className="p-3"><Link to={`/bookings/${b.id}`} className="font-medium text-brand-700 hover:underline">{b.vehicleName}</Link></td>
                  <td className="p-3">{b.customerName ?? '—'}</td>
                  <td className="p-3">{b.ownerName ?? '—'}</td>
                  <td className="p-3 text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)}</td>
                  <td className="p-3 font-medium">{vnd(b.totalAmount)}</td>
                  <td className="p-3"><Badge status={b.status} label={statusLabel[b.status] ?? b.status} /></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No bookings.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>Trang {page + 1}/{data.totalPages}</span>
          <Button variant="secondary" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Sau</Button>
        </div>
      )}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
