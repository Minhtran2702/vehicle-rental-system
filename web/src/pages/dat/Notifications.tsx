import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Noti, deleteReadNotifications, listNotifications, markAllRead, markRead } from '../../api/notify'
import { errorMessage } from '../../api/client'
import Button from '../../components/Button'
import Modal from '../../components/Modal'
import Spinner from '../../components/Spinner'

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })
const changed = () => window.dispatchEvent(new Event('vrs-notifications-changed'))

/** Thông báo của tôi: thông báo mới ở trên, bấm vào để đánh dấu đã đọc. */
export default function Notifications() {
  const [items, setItems] = useState<Noti[] | null>(null)
  const [page, setPage] = useState(0)
  const [pages, setPages] = useState(1)
  const [err, setErr] = useState('')
  const nav = useNavigate()
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    listNotifications(page).then((r) => { setItems(r.items); setPages(r.totalPages) }).catch((e) => setErr(errorMessage(e)))
  }, [page])
  if (!items) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  async function open(n: Noti) {
    if (!n.read) {
      try { await markRead(n.id); setItems((c) => (c ?? []).map((x) => (x.id === n.id ? { ...x, read: true } : x))); changed() } catch (e) { setErr(errorMessage(e)) }
    }
    // Thông báo về đơn / thanh toán thì nhảy thẳng tới đơn đó
    if (n.refId && (n.type === 'BOOKING' || n.type === 'PAYMENT')) nav(`/bookings/${n.refId}`)
    // Thông báo có đánh giá mới thì nhảy tới xe (thông báo cũ chưa có xe thì tới trang Đánh giá)
    else if (n.type === 'REVIEW') nav(n.refId ? `/vehicles/${n.refId}#reviews` : '/reviews')
  }
  async function readAll() {
    try { await markAllRead(); setItems((c) => (c ?? []).map((x) => ({ ...x, read: true }))); changed() } catch (e) { setErr(errorMessage(e)) }
  }

  async function clearRead() {
    setClearing(true)
    try {
      await deleteReadNotifications()
      const r = await listNotifications(0)
      setPage(0); setItems(r.items); setPages(r.totalPages); changed()
    } catch (e) { setErr(errorMessage(e)) }
    setClearing(false); setConfirmClear(false)
  }

  const unread = items.filter((n) => !n.read).length
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-brand-900">Notifications</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={readAll} disabled={unread === 0}>Mark all as read</Button>
          <Button variant="secondary" onClick={() => setConfirmClear(true)} disabled={items.every((n) => !n.read)}>Delete read notifications</Button>
        </div>
      </div>
      {err && <p className="mb-3 text-sm text-red-600">{err}</p>}
      {items.length === 0 ? <p className="text-slate-600">You have no notifications yet.</p> : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <button onClick={() => open(n)} className={`w-full rounded-2xl border p-4 text-left transition hover:border-road-500 ${n.read ? 'bg-white' : 'border-l-4 border-l-road-500 bg-amber-50/60'}`}>
                <div className="flex items-start justify-between gap-3">
                  <p className={`${n.read ? 'font-medium' : 'font-bold'} text-brand-900`}>{n.title}</p>
                  <span className="shrink-0 text-xs text-slate-500">{fmt(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{n.message}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>Trang {page + 1}/{pages}</span>
          <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Sau</Button>
        </div>
      )}
      <Modal open={confirmClear} title="Delete read notifications?" onClose={() => setConfirmClear(false)}>
        <p className="text-sm text-slate-600">Read notifications will be permanently deleted and cannot be restored. Unread notifications are kept.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmClear(false)}>Keep</Button>
          <Button variant="danger" loading={clearing} onClick={clearRead}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
