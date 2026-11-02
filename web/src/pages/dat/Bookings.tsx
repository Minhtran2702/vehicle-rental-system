import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Booking, incomingBookings, myBookings, statusLabel } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import useUnreadBookings from '../../components/useUnreadBookings'
import OwnerBookings from './OwnerBookings'

export const fmtTime = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

const NewPill = () => <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">Mới</span>
const Count = ({ n }: { n: number }) => n > 0 ? <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{n}</span> : null

/** Đơn của tôi: tab "Xe tôi thuê" (đơn mình đặt) và "Xe tôi cho thuê" (đơn gửi tới xe của mình). Đơn có thông báo mới được làm nổi bật. */
export default function Bookings() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'owner' ? 'owner' : 'renter'
  const refs = useUnreadBookings()
  const [mineIds, setMineIds] = useState<Set<string>>(new Set())
  const [incomingIds, setIncomingIds] = useState<Set<string>>(new Set())
  useEffect(() => {
    myBookings().then((l) => setMineIds(new Set(l.map((b) => b.id)))).catch(() => {})
    incomingBookings().then((l) => setIncomingIds(new Set(l.map((b) => b.id)))).catch(() => {})
  }, [])
  const unread = new Set(refs)
  const renterN = [...unread].filter((id) => mineIds.has(id)).length
  const ownerN = [...unread].filter((id) => incomingIds.has(id)).length
  const tabs = [{ id: 'renter', label: 'Xe tôi thuê', n: renterN }, { id: 'owner', label: 'Xe tôi cho thuê', n: ownerN }]
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-brand-900">Đơn của tôi</h1>
      <div className="mb-5 flex gap-2 border-b">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setParams(t.id === 'owner' ? { tab: 'owner' } : {})}
            className={`-mb-px flex items-center border-b-2 px-4 py-2 text-sm font-semibold ${tab === t.id ? 'border-road-500 text-brand-900' : 'border-transparent text-slate-500 hover:text-brand-900'}`}>
            {t.label}<Count n={t.n} />
          </button>
        ))}
      </div>
      {tab === 'owner' ? <OwnerBookings unread={unread} /> : <RenterBookings unread={unread} />}
    </div>
  )
}

function RenterBookings({ unread }: { unread: Set<string> }) {
  const [items, setItems] = useState<Booking[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { myBookings().then(setItems).catch((e) => setErr(errorMessage(e))) }, [])
  if (!items) return err ? <p className="text-red-600">{err}</p> : <Spinner />
  if (items.length === 0) return <p className="text-slate-600">Bạn chưa thuê xe nào.</p>
  return (
    <ul className="space-y-3">
      {items.map((b) => {
        const isNew = unread.has(b.id)
        return (
          <li key={b.id}>
            <Link to={`/bookings/${b.id}`} className={`flex items-center justify-between gap-4 rounded-2xl border bg-white p-4 transition hover:-translate-y-0.5 hover:shadow ${isNew ? 'border-road-500 bg-amber-50 ring-2 ring-road-500/40' : 'hover:border-road-500'}`}>
              <div>
                <p className="font-bold text-brand-900">{b.vehicleName}{isNew && <NewPill />}</p>
                <p className="text-sm text-slate-600">{fmtTime(b.pickupDatetime)} → {fmtTime(b.returnDatetime)} · {b.totalDays} ngày</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{vnd(b.totalAmount)}</p>
                <Badge status={b.status} label={statusLabel[b.status] ?? b.status} />
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
