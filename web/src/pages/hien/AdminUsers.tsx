import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserPage, UserRow, listUsers, setUserStatus } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import ReasonModal from '../../components/ReasonModal'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN')
const TABS = [
  { v: '', t: 'Tất cả' },
  { v: 'ACTIVE', t: 'Đang hoạt động' },
  { v: 'LOCKED', t: 'Bị khoá' },
]
// màu nền avatar chữ cái đầu, chọn theo email để mỗi người một màu cố định
const TINTS = ['bg-blue-100 text-blue-800', 'bg-amber-100 text-amber-800', 'bg-emerald-100 text-emerald-800', 'bg-purple-100 text-purple-800', 'bg-rose-100 text-rose-800', 'bg-cyan-100 text-cyan-800']
const tintOf = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]

/** Admin: danh sách người dùng. Tìm theo tên / email / số điện thoại, lọc theo trạng thái, khoá / mở khoá tài khoản. */
export default function AdminUsers() {
  const { user: me } = useAuth()
  const nav = useNavigate()
  const [data, setData] = useState<UserPage | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState('')
  const [lockTarget, setLockTarget] = useState<UserRow | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [appliedQ, setAppliedQ] = useState('') // chỉ đổi khi bấm Tìm / Enter, để gõ chữ không gọi API liên tục

  useEffect(() => {
    listUsers({ q: appliedQ, status, page }).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [appliedQ, status, page])

  function submit(e: FormEvent) {
    e.preventDefault()
    setPage(0); setAppliedQ(q.trim())
  }

  async function apply(u: UserRow, lock: boolean, reason?: string) {
    setBusyId(u.id)
    try {
      const nu = await setUserStatus(u.id, lock ? 'LOCKED' : 'ACTIVE', reason)
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === nu.id ? nu : x)) })
      setMsg(lock ? 'Đã khoá tài khoản' : 'Đã mở khoá tài khoản')
    } catch (x) { setErr(errorMessage(x)) } finally { setBusyId('') }
  }

  // Khoá thì hỏi lý do trước; mở khoá thì làm luôn
  function toggle(u: UserRow) {
    if (u.status === 'ACTIVE') setLockTarget(u)
    else apply(u, false)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Người dùng</h1>
          <p className="text-sm text-slate-500">{data ? `${data.totalItems} tài khoản` : 'Đang tải…'}</p>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {TABS.map((t) => (
            <button key={t.v} onClick={() => { setStatus(t.v); setPage(0) }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${status === t.v ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900'}`}>{t.t}</button>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="relative mb-4">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên, email, số điện thoại… (Enter để tìm)"
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
      </form>

      {!data ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : data.items.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-slate-500">Không có người dùng nào khớp.</div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
          {data.items.map((u) => {
            const locked = u.status !== 'ACTIVE'
            const protectedRow = u.id === me?.id || u.role === 'ADMIN'
            return (
              <li key={u.id} onClick={() => nav(`/admin/users/${u.id}`)} className={`flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition hover:bg-slate-50 ${locked ? 'bg-slate-50' : ''}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold ${locked ? 'bg-slate-200 text-slate-500' : tintOf(u.email)}`}>
                  {(u.fullName[0] ?? '?').toUpperCase()}
                </span>
                <div className="min-w-0 flex-1 basis-56">
                  <p className={`flex items-center gap-2 font-semibold ${locked ? 'text-slate-500' : 'text-brand-900'}`}>
                    <span className="truncate">{u.fullName}</span>
                    {u.role === 'ADMIN' && <span className="rounded-md bg-brand-900 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Admin</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{u.email}</p>
                </div>
                <div className="hidden w-32 text-sm text-slate-600 md:block">{u.phone ?? '—'}</div>
                <div className="hidden w-24 text-sm text-slate-500 md:block">{day(u.createdAt)}</div>
                <span className={`inline-flex w-28 items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${locked ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                  <i className={`h-1.5 w-1.5 rounded-full ${locked ? 'bg-red-500' : 'bg-emerald-500'}`} />{locked ? 'Bị khoá' : 'Hoạt động'}
                </span>
                <div className="w-24 text-right">
                  {protectedRow ? <span className="text-xs text-slate-300">—</span> : (
                    <button disabled={busyId === u.id} onClick={(e) => { e.stopPropagation(); toggle(u) }}
                      className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${locked ? 'border-brand-200 text-brand-700 hover:bg-brand-50' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
                      {busyId === u.id ? '…' : locked ? 'Mở khoá' : 'Khoá'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Pagination page={data?.page ?? 0} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      <ReasonModal open={!!lockTarget} title={`Khoá tài khoản ${lockTarget?.email ?? ''}`} hint="Người này sẽ không đăng nhập được nữa. Lý do sẽ hiện cho họ khi đăng nhập."
        confirmText="Khoá tài khoản" onClose={() => setLockTarget(null)}
        onConfirm={async (r) => { const t = lockTarget!; setLockTarget(null); await apply(t, true, r) }} />
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && data && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
