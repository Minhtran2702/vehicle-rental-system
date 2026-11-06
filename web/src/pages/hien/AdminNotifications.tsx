import { FormEvent, useEffect, useState } from 'react'
import { Broadcast, broadcastHistory, sendBroadcast } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

const when = (iso: string) => new Date(iso).toLocaleString('vi-VN')

/** Admin: gửi thông báo cho mọi người dùng (hiện ở chuông thông báo trên web và app), xem lại các thông báo đã gửi. */
export default function AdminNotifications() {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [history, setHistory] = useState<Broadcast[] | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = () => broadcastHistory().then(setHistory).catch((e) => setErr(errorMessage(e)))
  useEffect(() => { load() }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!window.confirm('Gửi thông báo này cho tất cả người dùng?')) return
    setSending(true)
    try {
      const b = await sendBroadcast(title, message)
      setMsg(`Đã gửi cho ${b.recipients} người dùng`)
      setTitle(''); setMessage(''); load()
    } catch (x) { setErr(errorMessage(x)) } finally { setSending(false) }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-extrabold text-brand-900">Thông báo hệ thống</h1>
      <p className="mb-5 text-sm text-slate-500">Gửi đến mọi tài khoản đang hoạt động (không gồm admin), ví dụ khi có coupon mới hoặc bảo trì hệ thống.</p>

      <form onSubmit={submit} className="mb-8 space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required placeholder="Tiêu đề"
          className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} required rows={4} placeholder="Nội dung thông báo"
          className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">{message.length}/1000</span>
          <button disabled={sending || !title.trim() || !message.trim()} className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {sending ? 'Đang gửi…' : 'Gửi thông báo'}
          </button>
        </div>
      </form>

      <h2 className="mb-3 text-lg font-bold text-brand-900">Đã gửi gần đây</h2>
      {!history ? <Spinner /> : history.length === 0 ? (
        <p className="rounded-2xl border bg-white p-6 text-center text-slate-500">Chưa gửi thông báo nào.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
          {history.map((h, i) => (
            <li key={i} className="px-5 py-3">
              <p className="font-semibold text-brand-900">{h.title}</p>
              <p className="text-sm text-slate-600">{h.message}</p>
              <p className="mt-1 text-xs text-slate-400">{when(h.sentAt)} · {h.recipients} người nhận</p>
            </li>
          ))}
        </ul>
      )}
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
