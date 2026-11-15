import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { UserDetail, getUserDetail, setUserStatus } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Spinner from '../../components/Spinner'
import ReasonModal from '../../components/ReasonModal'
import Toast from '../../components/Toast'

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB') : '—')
const GENDER: Record<string, string> = { MALE: 'Nam', FEMALE: 'Female', OTHER: 'Other' }
const VSTATUS: Record<string, string> = { ACTIVE: 'Being rented', INACTIVE: 'Suspended', MAINTENANCE: 'Maintenance', HIDDEN: 'Hidden' }

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4 border-b py-2.5 text-sm last:border-0"><span className="text-slate-500">{label}</span><span className="text-right font-medium text-slate-800">{value}</span></div>
}

/** Admin: hồ sơ cá nhân của một người dùng, số liệu hoạt động, các xe họ sở hữu, khoá / mở khoá. */
export default function AdminUserDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { user: me } = useAuth()
  const [u, setU] = useState<UserDetail | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [askLock, setAskLock] = useState(false)

  useEffect(() => { getUserDetail(id).then(setU).catch((e) => setErr(errorMessage(e))) }, [id])

  async function apply(lock: boolean, reason?: string) {
    if (!u) return
    setBusy(true)
    try { const r = await setUserStatus(u.id, lock ? 'LOCKED' : 'ACTIVE', reason); setU({ ...u, status: r.status, lockReason: lock ? reason ?? null : null }); setMsg(lock ? 'Account locked' : 'Account unlocked') }
    catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }

  // Khoá thì hỏi lý do trước; mở khoá thì làm luôn
  function toggle() {
    if (!u) return
    if (u.status === 'ACTIVE') setAskLock(true)
    else apply(false)
  }

  if (!u) return <div className="mx-auto max-w-4xl">{err ? <p className="text-red-600">{err}</p> : <Spinner />}</div>
  const locked = u.status !== 'ACTIVE'
  const protectedRow = u.id === me?.id || u.role === 'ADMIN'
  const stats = [['Rentals', u.rentedBookings], ['Incoming bookings (owner)', u.ownerBookings], ['Reviews written', u.reviewsWritten], ['Vehicles owned', u.vehicles.length]] as const

  return (
    <div className="mx-auto max-w-4xl">
      <button onClick={() => nav('/admin/users')} className="mb-4 text-sm text-slate-500 hover:text-brand-700">← User list</button>
      <div className="mb-5 flex flex-wrap items-center gap-5 rounded-2xl border bg-white p-6 shadow-sm">
        {u.avatarUrl
          ? <img src={u.avatarUrl} alt="" className="h-24 w-24 rounded-full object-cover ring-4 ring-brand-100" />
          : <span className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-100 text-4xl font-bold text-brand-700">{(u.fullName[0] ?? '?').toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold text-brand-900">
            {u.fullName}
            {u.role === 'ADMIN' && <span className="rounded-md bg-brand-900 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Admin</span>}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${locked ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{locked ? 'Locked' : 'Active'}</span>
            {locked && u.lockReason && <span className="text-xs text-red-600">Reason: {u.lockReason}</span>}
          </h1>
          <p className="text-slate-500">{u.email}</p>
          {u.bio && <p className="mt-2 text-sm text-slate-600">{u.bio}</p>}
        </div>
        {!protectedRow && (
          <button disabled={busy} onClick={toggle}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${locked ? 'border-brand-200 text-brand-700 hover:bg-brand-50' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
            {busy ? '…' : locked ? 'Unlock' : 'Lock account'}
          </button>
        )}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([t, n]) => (
          <div key={t} className="rounded-2xl border bg-white p-4 text-center shadow-sm"><p className="text-2xl font-extrabold text-brand-900">{n}</p><p className="text-xs text-slate-500">{t}</p></div>
        ))}
      </div>

      <section className="mb-5 rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="mb-2 font-bold text-brand-900">Personal information</h2>
        <div className="grid gap-x-8 md:grid-cols-2">
          <div>
            <Row label="Phone number" value={u.phone ?? '—'} />
            <Row label="Date of birth" value={day(u.dateOfBirth)} />
            <Row label="Gender" value={u.gender ? GENDER[u.gender] ?? u.gender : '—'} />
          </div>
          <div>
            <Row label="Email verified" value={u.emailVerified ? 'Verified' : 'Not yet'} />
            <Row label="Joined" value={day(u.createdAt)} />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-brand-900">Vehicles owned <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-700">{u.vehicles.length}</span></h2>
        {u.vehicles.length === 0 ? <p className="py-3 text-sm text-slate-500">No vehicles listed yet.</p> : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[...u.vehicles].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })).map((v) => (
              <li key={v.id}>
                <Link to={`/vehicles/${v.id}`} className="flex h-full items-center justify-between gap-3 rounded-xl border bg-slate-50 px-4 py-3 text-sm transition hover:border-brand-500 hover:bg-white hover:shadow-sm">
                  <span className="min-w-0"><span className="block truncate font-semibold text-brand-900">{v.name}</span><span className="block text-xs tracking-wide text-slate-500">{v.licensePlate}</span></span>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">{VSTATUS[v.status] ?? v.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ReasonModal open={askLock} title={`Lock account ${u.email}`} hint="This person will no longer be able to sign in. The reason will be shown to them when they try to sign in."
        confirmText="Lock account" onClose={() => setAskLock(false)}
        onConfirm={async (r) => { setAskLock(false); await apply(true, r) }} />
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
