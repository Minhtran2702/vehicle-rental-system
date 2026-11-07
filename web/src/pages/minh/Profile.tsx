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
    try { await requestAccountDeletion(delReason); setMsg('Account deletion request sent, an administrator will contact you'); setDelOpen(false); setDelReason('') } catch (x) { setErr(errorMessage(x)) } finally { setDelBusy(false) }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setSaving(true)
    try { await updateProfile(p!); setMsg('Profile saved'); setEditing(false) } catch (x) { setErr(errorMessage(x)) } finally { setSaving(false) }
  }

  async function submitPw(e: FormEvent) {
    e.preventDefault()
    if (pw.next.length < 8) return setErr('New password must be at least 8 characters')
    if (!/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next)) return setErr('New password must contain both letters and digits')
    if (pw.next !== pw.again) return setErr('Passwords do not match')
    try {
      await changePassword(pw.old, pw.next)
      setPwOpen(false); setPw({ old: '', next: '', again: '' }); setMsg('Password changed')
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
      setP(np); setMsg('Profile photo updated')
    } catch (x) { setErr(errorMessage(x)) }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="text-2xl font-extrabold text-brand-900">My account</h1>
      <nav className="no-scrollbar -mt-4 flex gap-2 overflow-x-auto">
        {[['/profile', 'Account'], ['/favorites', 'Favorite cars'], ['/bookings', 'My trips'], ['/my-vehicles', 'My vehicles'], ['/reviews', 'Reviews']].map(([to, t]) => (
          <Link key={to} to={to} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${to === '/profile' ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-500'}`}>{t}</Link>
        ))}
      </nav>

      <section className="rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-extrabold text-brand-900">Account information</h2>
            <button type="button" onClick={() => setEditing((e) => !e)} aria-label="Edit" className="flex h-9 w-9 items-center justify-center rounded-full border hover:bg-slate-50">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
          </div>
          <div className="rounded-2xl border px-5 py-3 text-center"><span className="text-3xl font-extrabold text-brand-600">{trips}</span> <span className="text-sm text-slate-500">trips</span></div>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-[260px_1fr]">
        <div className="flex flex-col items-center gap-2">
          {p.avatarUrl
            ? <img src={p.avatarUrl} alt="avatar" className="h-32 w-32 rounded-full object-cover ring-4 ring-brand-100" />
            : <div className="flex h-32 w-32 items-center justify-center rounded-full bg-brand-100 text-4xl font-bold text-brand-700 ring-4 ring-brand-50">{p.fullName.charAt(0).toUpperCase()}</div>}
          <p className="mt-1 text-xl font-bold text-brand-900">{p.fullName}</p>
          {editing && (
            <label className="cursor-pointer rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50">
              Change profile photo
              <input type="file" accept="image/*" className="hidden" onChange={onAvatar} />
            </label>
          )}
        </div>

        <div>
        {!editing ? (
          <>
            <dl className="space-y-3 rounded-2xl bg-slate-50 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Date of birth</dt><dd className="font-semibold">{p.dob ? new Date(p.dob).toLocaleDateString('en-GB') : '--/--/----'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Gender</dt><dd className="font-semibold">{{ MALE: 'Nam', FEMALE: 'Female', OTHER: 'Other' }[p.gender] ?? '—'}</dd></div>
            </dl>
            <div className="mt-2 divide-y text-sm">
              <div className="flex items-center justify-between py-4"><dt className="text-slate-500">Phone number</dt><dd className="flex items-center gap-3 font-semibold">{p.phone || 'Not updated'} <button type="button" onClick={() => setEditing(true)} aria-label="Edit" className="text-slate-500 hover:text-brand-600"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button></dd></div>
              <div className="flex items-center justify-between py-4"><dt className="flex items-center gap-2 text-slate-500">Email <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">Verified</span></dt><dd className="font-semibold">{p.email}</dd></div>
              {[['Facebook', '#1877F2', 'f'], ['Google', '#EA4335', 'G']].map(([name, color, ch]) => (
                <div key={name} className="flex items-center justify-between py-4">
                  <dt className="flex items-center gap-2 text-slate-500">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: color }}>{ch}</span>{name}
                  </dt>
                  <dd>
                    <button type="button" onClick={() => setMsg(`Linking ${name} is coming soon`)} className="flex items-center gap-3 font-semibold text-slate-900 hover:text-brand-600">Add link <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg></button>
                  </dd>
                </div>
              ))}
              {p.bio && <div className="flex items-start justify-between gap-6 py-4"><dt className="text-slate-500">About</dt><dd className="max-w-md text-right">{p.bio}</dd></div>}
            </div>
          </>
        ) : (
          <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" value={p.fullName} onChange={(e) => set('fullName', e.target.value)} required />
            <Input label="Email (cannot be changed)" value={p.email} disabled className="bg-slate-100" />
            <Input label="Phone number" value={p.phone} onChange={(e) => set('phone', e.target.value)} />
            <Input label="Date of birth" type="date" value={p.dob} onChange={(e) => set('dob', e.target.value)} />
            <Select label="Gender" value={p.gender} onChange={(e) => set('gender', e.target.value as ProfileT['gender'])}>
              <option value="MALE">Nam</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
            </Select>
            <div className="sm:col-span-2"><Textarea label="About" value={p.bio} onChange={(e) => set('bio', e.target.value)} /></div>
            <div className="flex justify-end gap-2 sm:col-span-2"><Button variant="secondary" type="button" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit" loading={saving}>Save changes</Button></div>
          </form>
        )}
        </div>
        </div>
      </section>

      <section className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-sm">
        <div><h2 className="text-lg font-semibold">Password</h2><p className="text-sm text-slate-500">Change your sign-in password.</p></div>
        <Button variant="secondary" onClick={() => setPwOpen(true)}>Change password</Button>
      </section>

      <section className="divide-y rounded-xl border bg-white shadow-sm">
        <button type="button" onClick={() => setPolicyOpen(true)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50">
          <svg className="h-6 w-6 text-slate-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" /><rect x="9.5" y="10.5" width="5" height="4" rx="1" /><path d="M10.5 10.5V9a1.5 1.5 0 013 0v1.5" /></svg>
          <span className="flex-1 font-medium">Data protection policy</span>
          <span className="text-slate-400">›</span>
        </button>
        <button type="button" onClick={() => setDelOpen(true)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-red-50">
          <svg className="h-6 w-6 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11l4 5M14 11l-4 5" /></svg>
          <span className="flex-1 font-medium text-red-600">Account deletion request</span>
          <span className="text-slate-400">›</span>
        </button>
      </section>

      <Modal open={policyOpen} title="Data protection policy" onClose={() => setPolicyOpen(false)}>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1 text-sm leading-relaxed text-slate-700">
          <p><b>1. Data we collect.</b> Full name, date of birth, gender, phone number, email, profile photo and documents (ID card, driver's license) when you register to rent or list a car, plus your booking and payment history.</p>
          <p><b>2. How we use it.</b> Verifying accounts, processing bookings, communication between owners and renters, support and dispute resolution, and improving service quality.</p>
          <p><b>3. Sharing information.</b> We only share your name and phone number between the owner and the renter when there is a valid booking. We do not sell personal data to third parties.</p>
          <p><b>4. Security.</b> Passwords are encrypted, and sensitive information such as ID card and phone numbers is masked when shown to others; only the account holder and administrators can see it in full.</p>
          <p><b>5. Your rights.</b> You can view and edit your profile, change your password and request account deletion at any time on this page.</p>
          <p><b>6. Retention.</b> Transaction data may be retained as required by law even after an account is deleted.</p>
        </div>
        <div className="mt-4 flex justify-end"><Button onClick={() => setPolicyOpen(false)}>Got it</Button></div>
      </Modal>

      <Modal open={delOpen} title="Account deletion request" onClose={() => setDelOpen(false)}>
        <form onSubmit={submitDelete} className="space-y-3">
          <p className="text-sm text-slate-600">The request will be sent to an administrator. Your account is deleted only after ongoing rentals are completed; transaction data may be retained as required by regulations.</p>
          <Textarea label="Reason (optional)" value={delReason} onChange={(e) => setDelReason(e.target.value)} maxLength={500} />
          <div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setDelOpen(false)}>Cancel</Button><Button type="submit" loading={delBusy}>Send request</Button></div>
        </form>
      </Modal>

      <Modal open={pwOpen} title="Change password" onClose={() => setPwOpen(false)}>
        <form onSubmit={submitPw} className="space-y-3">
          <Input label="Current password" type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} required />
          <Input label="New password" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
          <Input label="Confirm new password" type="password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} required />
          <div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setPwOpen(false)}>Cancel</Button><Button type="submit">Change password</Button></div>
        </form>
      </Modal>

      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
