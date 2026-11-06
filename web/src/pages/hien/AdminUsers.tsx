import { FormEvent, useEffect, useState } from 'react'
import { UserPage, UserRow, listUsers, setUserStatus } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import DataTable from '../../components/DataTable'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

const sel = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm'
const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN')

/** Admin: danh sách người dùng, tìm theo tên / email / số điện thoại, lọc vai trò và trạng thái, khoá / mở khoá tài khoản. */
export default function AdminUsers() {
  const { user: me } = useAuth()
  const [data, setData] = useState<UserPage | null>(null)
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  // điều kiện đã áp dụng (chỉ đổi khi bấm Tìm, để gõ chữ không gọi API liên tục)
  const [applied, setApplied] = useState({ q: '', role: '', status: '' })

  useEffect(() => {
    listUsers({ ...applied, page }).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [applied, page])

  function submit(e: FormEvent) {
    e.preventDefault()
    setPage(0); setApplied({ q: q.trim(), role, status })
  }

  async function toggle(u: UserRow) {
    const lock = u.status === 'ACTIVE'
    if (lock && !window.confirm(`Khoá tài khoản ${u.email}? Người này sẽ không đăng nhập được nữa.`)) return
    setBusyId(u.id)
    try {
      const nu = await setUserStatus(u.id, lock ? 'LOCKED' : 'ACTIVE')
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === nu.id ? nu : x)) })
      setMsg(lock ? 'Đã khoá tài khoản' : 'Đã mở khoá tài khoản')
    } catch (x) { setErr(errorMessage(x)) } finally { setBusyId('') }
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-brand-900">Người dùng</h1>
      <form onSubmit={submit} className="mb-4 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên, email, số điện thoại…" className={`${sel} min-w-64 flex-1`} />
        <select value={role} onChange={(e) => setRole(e.target.value)} className={sel}>
          <option value="">Mọi vai trò</option><option value="CUSTOMER">Khách / chủ xe</option><option value="ADMIN">Admin</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={sel}>
          <option value="">Mọi trạng thái</option><option value="ACTIVE">Đang hoạt động</option><option value="LOCKED">Bị khoá</option>
        </select>
        <Button type="submit">Tìm</Button>
      </form>

      {!data ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : (
        <>
          <p className="mb-2 text-sm text-slate-600">{data.totalItems} người dùng</p>
          <DataTable<UserRow> rows={data.items} rowKey={(u) => u.id} empty="Không có người dùng nào khớp"
            columns={[
              { header: 'Họ tên', render: (u) => <span className="font-medium">{u.fullName}</span> },
              { header: 'Email', render: (u) => u.email },
              { header: 'Điện thoại', render: (u) => u.phone ?? '—' },
              { header: 'Vai trò', render: (u) => (u.role === 'ADMIN' ? <Badge status="IN_PROGRESS" label="Admin" /> : <Badge status="CONFIRMED" label="Khách / chủ xe" />) },
              { header: 'Ngày tạo', render: (u) => day(u.createdAt) },
              { header: 'Trạng thái', render: (u) => <Badge status={u.status === 'ACTIVE' ? 'ACTIVE' : 'REJECTED'} label={u.status === 'ACTIVE' ? 'Hoạt động' : 'Bị khoá'} /> },
              { header: '', render: (u) => (u.id === me?.id || u.role === 'ADMIN') ? <span className="text-xs text-slate-400">—</span>
                : <Button variant={u.status === 'ACTIVE' ? 'danger' : 'secondary'} loading={busyId === u.id} onClick={() => toggle(u)}>{u.status === 'ACTIVE' ? 'Khoá' : 'Mở khoá'}</Button> },
            ]} />
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && data && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
