import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { UserDetail, getUserDetail, setUserStatus } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Spinner from '../../components/Spinner'
import ReasonModal from '../../components/ReasonModal'
import Toast from '../../components/Toast'

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '—')
const GENDER: Record<string, string> = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' }
const VSTATUS: Record<string, string> = { ACTIVE: 'Đang cho thuê', INACTIVE: 'Tạm ngưng', MAINTENANCE: 'Bảo dưỡng', HIDDEN: 'Bị ẩn' }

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
    try { const r = await setUserStatus(u.id, lock ? 'LOCKED' : 'ACTIVE', reason); setU({ ...u, status: r.status, lockReason: lock ? reason ?? null : null }); setMsg(lock ? 'Đã khoá tài khoản' : 'Đã mở khoá tài khoản') }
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
  const stats = [['Lượt thuê xe', u.rentedBookings], ['Đơn nhận (chủ xe)', u.ownerBookings], ['Đánh giá đã viết', u.reviewsWritten], ['Xe đang sở hữu', u.vehicles.length]] as const

  return (
    <div className="mx-auto max-w-4xl">
      <button onClick={() => nav('/admin/users')} className="mb-4 text-sm text-slate-500 hover:text-brand-700">← Danh sách người dùng</button>
      <div className="mb-5 flex flex-wrap items-center gap-5 rounded-2xl border bg-white p-6 shadow-sm">
        {u.avatarUrl
          ? <img src={u.avatarUrl} alt="" className="h-24 w-24 rounded-full object-cover ring-4 ring-brand-100" />
          : <span className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-100 text-4xl font-bold text-brand-700">{(u.fullName[0] ?? '?').toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold text-brand-900">
            {u.fullName}
            {u.role === 'ADMIN' && <span className="rounded-md bg-brand-900 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Admin</span>}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${locked ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{locked ? 'Bị khoá' : 'Hoạt động'}</span>
            {locked && u.lockReason && <span className="text-xs text-red-600">Lý do: {u.lockReason}</span>}
          </h1>
          <p className="text-slate-500">{u.email}</p>
          {u.bio && <p className="mt-2 text-sm text-slate-600">{u.bio}</p>}
        </div>
        {!protectedRow && (
          <button disabled={busy} onClick={toggle}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${locked ? 'border-brand-200 text-brand-700 hover:bg-brand-50' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
            {busy ? '…' : locked ? 'Mở khoá' : 'Khoá tài khoản'}
          </button>
        )}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([t, n]) => (
          <div key={t} className="rounded-2xl border bg-white p-4 text-center shadow-sm"><p className="text-2xl font-extrabold text-brand-900">{n}</p><p className="text-xs text-slate-500">{t}</p></div>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-bold text-brand-900">Thông tin cá nhân</h2>
          <Row label="Số điện thoại" value={u.phone ?? '—'} />
          <Row label="Ngày sinh" value={day(u.dateOfBirth)} />
          <Row label="Giới tính" value={u.gender ? GENDER[u.gender] ?? u.gender : '—'} />
          <Row label="CCCD" value={u.idCardNumber ?? '—'} />
          <Row label="Bằng lái" value={u.driverLicenseNumber ?? '—'} />
          <Row label="Email xác thực" value={u.emailVerified ? 'Đã xác thực' : 'Chưa'} />
          <Row label="Ngày tham gia" value={day(u.createdAt)} />
        </section>
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-bold text-brand-900">Xe sở hữu</h2>
          {u.vehicles.length === 0 ? <p className="py-3 text-sm text-slate-500">Chưa đăng xe nào.</p> : (
            <ul className="divide-y">
              {u.vehicles.map((v) => (
                <li key={v.id}><Link to={`/vehicles/${v.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand-700">
                  <span><span className="font-medium">{v.name}</span><span className="block text-xs text-slate-500">{v.licensePlate}</span></span>
                  <span className="text-xs text-slate-500">{VSTATUS[v.status] ?? v.status}</span>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <ReasonModal open={askLock} title={`Khoá tài khoản ${u.email}`} hint="Người này sẽ không đăng nhập được nữa. Lý do sẽ hiện cho họ khi đăng nhập."
        confirmText="Khoá tài khoản" onClose={() => setAskLock(false)}
        onConfirm={async (r) => { setAskLock(false); await apply(true, r) }} />
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
