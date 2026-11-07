import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { myBookings } from '../../api/dat'
import { changePassword, deleteAddress, getProfile, listAddresses, saveAddress, updateProfile, uploadImage } from '../../api/minh'
import { errorMessage } from '../../api/client'
import Button from '../../components/Button'
import Input from '../../components/Input'
import { Textarea, Select } from '../../components/Field'
import Modal from '../../components/Modal'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import type { Address, Profile as ProfileT } from '../../types/minh'

const emptyAddr: Omit<Address, 'id'> = { label: '', line: '', district: '', city: '', isDefault: false }

export default function Profile() {
  const [p, setP] = useState<ProfileT | null>(null)
  const [addrs, setAddrs] = useState<Address[]>([])
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState(false)
  const [trips, setTrips] = useState(0)
  const [pwOpen, setPwOpen] = useState(false)
  const [pw, setPw] = useState({ old: '', next: '', again: '' })
  const [edit, setEdit] = useState<(Omit<Address, 'id'> & { id?: number }) | null>(null)

  useEffect(() => {
    getProfile().then(setP).catch((x) => setErr(errorMessage(x)))
    myBookings().then((b) => setTrips(b.filter((x) => x.status === 'COMPLETED').length)).catch(() => {})
    listAddresses().then(setAddrs).catch((x) => setErr(errorMessage(x)))
  }, [])
  if (!p) return <Spinner />

  const set = <K extends keyof ProfileT>(k: K, v: ProfileT[K]) => setP({ ...p, [k]: v })

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setSaving(true)
    try { await updateProfile(p!); setMsg('Đã lưu hồ sơ'); setEditing(false) } catch (x) { setErr(errorMessage(x)) } finally { setSaving(false) }
  }

  async function submitPw(e: FormEvent) {
    e.preventDefault()
    if (pw.next.length < 8) return setErr('Mật khẩu mới tối thiểu 8 ký tự')
    if (!/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next)) return setErr('Mật khẩu mới cần có cả chữ và số')
    if (pw.next !== pw.again) return setErr('Mật khẩu nhập lại không khớp')
    try {
      await changePassword(pw.old, pw.next)
      setPwOpen(false); setPw({ old: '', next: '', again: '' }); setMsg('Đã đổi mật khẩu')
    } catch (x) { setErr(errorMessage(x)) }
  }

  async function onAvatar(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const url = await uploadImage(file)
      const np = { ...p!, avatarUrl: url }
      await updateProfile(np) // lưu luôn ảnh đại diện mới
      setP(np); setMsg('Đã đổi ảnh đại diện')
    } catch (x) { setErr(errorMessage(x)) }
  }

  async function submitAddr(e: FormEvent) {
    e.preventDefault()
    if (!edit) return
    try { setAddrs(await saveAddress(edit)); setEdit(null); setMsg('Đã lưu địa chỉ') } catch (x) { setErr(errorMessage(x)) }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="text-2xl font-extrabold text-brand-900">Tài khoản của tôi</h1>
      <nav className="no-scrollbar -mt-4 flex gap-2 overflow-x-auto">
        {[['/profile', 'Tài khoản'], ['/favorites', 'Xe yêu thích'], ['/bookings', 'Chuyến của tôi'], ['/my-vehicles', 'Xe của tôi'], ['/reviews', 'Đánh giá']].map(([to, t]) => (
          <Link key={to} to={to} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${to === '/profile' ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-500'}`}>{t}</Link>
        ))}
      </nav>

      <section className="rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-extrabold text-brand-900">Thông tin tài khoản</h2>
            <button type="button" onClick={() => setEditing((e) => !e)} aria-label="Chỉnh sửa" className="flex h-9 w-9 items-center justify-center rounded-full border hover:bg-slate-50">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
          </div>
          <div className="rounded-2xl border px-5 py-3 text-center"><span className="text-3xl font-extrabold text-brand-600">{trips}</span> <span className="text-sm text-slate-500">chuyến</span></div>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-[260px_1fr]">
        <div className="flex flex-col items-center gap-2">
          {p.avatarUrl
            ? <img src={p.avatarUrl} alt="avatar" className="h-32 w-32 rounded-full object-cover ring-4 ring-brand-100" />
            : <div className="flex h-32 w-32 items-center justify-center rounded-full bg-brand-100 text-4xl font-bold text-brand-700 ring-4 ring-brand-50">{p.fullName.charAt(0).toUpperCase()}</div>}
          <p className="mt-1 text-xl font-bold text-brand-900">{p.fullName}</p>
          {editing && (
            <label className="cursor-pointer rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50">
              Đổi ảnh đại diện
              <input type="file" accept="image/*" className="hidden" onChange={onAvatar} />
            </label>
          )}
        </div>

        <div>
        {!editing ? (
          <>
            <dl className="space-y-3 rounded-2xl bg-slate-50 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Ngày sinh</dt><dd className="font-semibold">{p.dob ? new Date(p.dob).toLocaleDateString('vi-VN') : '--/--/----'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Giới tính</dt><dd className="font-semibold">{{ MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' }[p.gender] ?? '—'}</dd></div>
            </dl>
            <div className="mt-2 divide-y text-sm">
              <div className="flex items-center justify-between py-4"><dt className="text-slate-500">Số điện thoại</dt><dd className="flex items-center gap-3 font-semibold">{p.phone || 'Chưa cập nhật'} <button type="button" onClick={() => setEditing(true)} aria-label="Sửa" className="text-slate-500 hover:text-brand-600"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button></dd></div>
              <div className="flex items-center justify-between py-4"><dt className="flex items-center gap-2 text-slate-500">Email <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">Đã xác thực</span></dt><dd className="font-semibold">{p.email}</dd></div>
              {[['Facebook', '#1877F2', 'f'], ['Google', '#EA4335', 'G']].map(([name, color, ch]) => (
                <div key={name} className="flex items-center justify-between py-4">
                  <dt className="flex items-center gap-2 text-slate-500">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: color }}>{ch}</span>{name}
                  </dt>
                  <dd>
                    <button type="button" onClick={() => setMsg(`Liên kết ${name} sẽ sớm có`)} className="flex items-center gap-3 font-semibold text-slate-900 hover:text-brand-600">Thêm liên kết <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg></button>
                  </dd>
                </div>
              ))}
              {p.bio && <div className="flex items-start justify-between gap-6 py-4"><dt className="text-slate-500">Giới thiệu</dt><dd className="max-w-md text-right">{p.bio}</dd></div>}
            </div>
          </>
        ) : (
          <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
            <Input label="Họ và tên" value={p.fullName} onChange={(e) => set('fullName', e.target.value)} required />
            <Input label="Email (không đổi được)" value={p.email} disabled className="bg-slate-100" />
            <Input label="Số điện thoại" value={p.phone} onChange={(e) => set('phone', e.target.value)} />
            <Input label="Ngày sinh" type="date" value={p.dob} onChange={(e) => set('dob', e.target.value)} />
            <Select label="Giới tính" value={p.gender} onChange={(e) => set('gender', e.target.value as ProfileT['gender'])}>
              <option value="MALE">Nam</option><option value="FEMALE">Nữ</option><option value="OTHER">Khác</option>
            </Select>
            <div className="sm:col-span-2"><Textarea label="Giới thiệu" value={p.bio} onChange={(e) => set('bio', e.target.value)} /></div>
            <div className="flex justify-end gap-2 sm:col-span-2"><Button variant="secondary" type="button" onClick={() => setEditing(false)}>Hủy</Button><Button type="submit" loading={saving}>Lưu thay đổi</Button></div>
          </form>
        )}
        </div>
        </div>
      </section>

      <section className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-sm">
        <div><h2 className="text-lg font-semibold">Mật khẩu</h2><p className="text-sm text-slate-500">Đổi mật khẩu đăng nhập của bạn.</p></div>
        <Button variant="secondary" onClick={() => setPwOpen(true)}>Đổi mật khẩu</Button>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Sổ địa chỉ</h2>
          <Button onClick={() => setEdit({ ...emptyAddr })}>+ Thêm địa chỉ</Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {addrs.map((a) => (
            <div key={a.id} className="rounded-xl border bg-white p-4 shadow-sm">
              <div className="mb-1 flex items-center gap-2">
                <span className="font-semibold">{a.label}</span>
                {a.isDefault && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">Mặc định</span>}
              </div>
              <p className="text-sm text-slate-500">{a.line}, {a.district}, {a.city}</p>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" onClick={() => setEdit(a)}>Sửa</Button>
                <Button variant="danger" onClick={async () => { if (confirm('Xóa địa chỉ này?')) { setAddrs(await deleteAddress(a.id)); setMsg('Đã xóa địa chỉ') } }}>Xóa</Button>
              </div>
            </div>
          ))}
          {addrs.length === 0 && <p className="text-sm text-slate-500">Chưa có địa chỉ nào.</p>}
        </div>
      </section>

      <Modal open={!!edit} title={edit?.id ? 'Sửa địa chỉ' : 'Thêm địa chỉ'} onClose={() => setEdit(null)}>
        {edit && (
          <form onSubmit={submitAddr} className="space-y-3">
            <Input label="Tên gợi nhớ (Nhà, Công ty…)" value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} required />
            <Input label="Số nhà, đường" value={edit.line} onChange={(e) => setEdit({ ...edit, line: e.target.value })} required />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Quận / Huyện" value={edit.district} onChange={(e) => setEdit({ ...edit, district: e.target.value })} />
              <Input label="Tỉnh / Thành phố" value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} required />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={edit.isDefault} onChange={(e) => setEdit({ ...edit, isDefault: e.target.checked })} /> Đặt làm địa chỉ mặc định
            </label>
            <div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setEdit(null)}>Hủy</Button><Button type="submit">Lưu</Button></div>
          </form>
        )}
      </Modal>

      <Modal open={pwOpen} title="Đổi mật khẩu" onClose={() => setPwOpen(false)}>
        <form onSubmit={submitPw} className="space-y-3">
          <Input label="Mật khẩu hiện tại" type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} required />
          <Input label="Mật khẩu mới" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
          <Input label="Nhập lại mật khẩu mới" type="password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} required />
          <div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setPwOpen(false)}>Hủy</Button><Button type="submit">Đổi mật khẩu</Button></div>
        </form>
      </Modal>

      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
