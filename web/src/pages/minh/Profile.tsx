import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { myBookings } from '../../api/dat'
import { changePassword, getProfile, requestAccountDeletion, updateProfile, uploadImage } from '../../api/minh'
import { errorMessage } from '../../api/client'
import Button from '../../components/Button'
import Input from '../../components/Input'
import { Textarea, Select } from '../../components/Field'
import Modal from '../../components/Modal'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import type { Profile as ProfileT } from '../../types/minh'

export default function Profile() {
  const [p, setP] = useState<ProfileT | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState(false)
  const [trips, setTrips] = useState(0)
  const [pwOpen, setPwOpen] = useState(false)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [delReason, setDelReason] = useState('')
  const [delBusy, setDelBusy] = useState(false)
  const [pw, setPw] = useState({ old: '', next: '', again: '' })

  useEffect(() => {
    getProfile().then(setP).catch((x) => setErr(errorMessage(x)))
    myBookings().then((b) => setTrips(b.filter((x) => x.status === 'COMPLETED').length)).catch(() => {})
  }, [])
  if (!p) return <Spinner />

  const set = <K extends keyof ProfileT>(k: K, v: ProfileT[K]) => setP({ ...p, [k]: v })

  async function submitDelete(e: FormEvent) {
    e.preventDefault(); setDelBusy(true)
    try { await requestAccountDeletion(delReason); setMsg('Đã gửi yêu cầu xoá tài khoản, quản trị viên sẽ liên hệ xử lý'); setDelOpen(false); setDelReason('') } catch (x) { setErr(errorMessage(x)) } finally { setDelBusy(false) }
  }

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

      <section className="divide-y rounded-xl border bg-white shadow-sm">
        <button type="button" onClick={() => setPolicyOpen(true)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50">
          <svg className="h-6 w-6 text-slate-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" /><rect x="9.5" y="10.5" width="5" height="4" rx="1" /><path d="M10.5 10.5V9a1.5 1.5 0 013 0v1.5" /></svg>
          <span className="flex-1 font-medium">Chính sách bảo vệ dữ liệu</span>
          <span className="text-slate-400">›</span>
        </button>
        <button type="button" onClick={() => setDelOpen(true)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-red-50">
          <svg className="h-6 w-6 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11l4 5M14 11l-4 5" /></svg>
          <span className="flex-1 font-medium text-red-600">Yêu cầu xoá tài khoản</span>
          <span className="text-slate-400">›</span>
        </button>
      </section>

      <Modal open={policyOpen} title="Chính sách bảo vệ dữ liệu" onClose={() => setPolicyOpen(false)}>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1 text-sm leading-relaxed text-slate-700">
          <p><b>1. Dữ liệu chúng tôi thu thập.</b> Họ tên, ngày sinh, giới tính, số điện thoại, email, ảnh đại diện, giấy tờ (CCCD, GPLX) khi bạn đăng ký thuê hoặc cho thuê xe, cùng lịch sử đặt xe và thanh toán.</p>
          <p><b>2. Mục đích sử dụng.</b> Xác thực tài khoản, xử lý đặt xe, liên lạc giữa chủ xe và khách thuê, hỗ trợ và giải quyết tranh chấp, cải thiện chất lượng dịch vụ.</p>
          <p><b>3. Chia sẻ thông tin.</b> Chỉ chia sẻ họ tên và số điện thoại giữa chủ xe và khách thuê khi có đơn đặt xe hợp lệ. Chúng tôi không bán dữ liệu cá nhân cho bên thứ ba.</p>
          <p><b>4. Bảo mật.</b> Mật khẩu được mã hoá, thông tin nhạy cảm như CCCD, số điện thoại được che khi hiển thị cho người khác; chỉ chính chủ và quản trị viên được xem đầy đủ.</p>
          <p><b>5. Quyền của bạn.</b> Bạn có quyền xem, chỉnh sửa hồ sơ, đổi mật khẩu và yêu cầu xoá tài khoản bất cứ lúc nào ngay trong trang này.</p>
          <p><b>6. Lưu trữ.</b> Dữ liệu giao dịch có thể được giữ lại theo quy định pháp luật dù tài khoản đã xoá.</p>
        </div>
        <div className="mt-4 flex justify-end"><Button onClick={() => setPolicyOpen(false)}>Đã hiểu</Button></div>
      </Modal>

      <Modal open={delOpen} title="Yêu cầu xoá tài khoản" onClose={() => setDelOpen(false)}>
        <form onSubmit={submitDelete} className="space-y-3">
          <p className="text-sm text-slate-600">Yêu cầu sẽ được gửi tới quản trị viên. Tài khoản chỉ bị xoá sau khi các đơn thuê đang diễn ra hoàn tất; dữ liệu giao dịch có thể được giữ lại theo quy định.</p>
          <Textarea label="Lý do (không bắt buộc)" value={delReason} onChange={(e) => setDelReason(e.target.value)} maxLength={500} />
          <div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setDelOpen(false)}>Hủy</Button><Button type="submit" loading={delBusy}>Gửi yêu cầu</Button></div>
        </form>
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
