import { ChangeEvent, FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { checkAvailable, register, sendEmailCode, verifyEmailCode } from '../../api/minh'
import { errorFields, errorMessage } from '../../api/client'
import Button from '../../components/Button'
import Input from '../../components/Input'

// Giống quy tắc của backend (EmailRules): đuôi email phải nằm trong danh sách cho phép
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.(com|net|org|edu|gov|info|biz|io|co|me|dev|app|xyz|vn|us|uk|jp|kr|cn|fr|de|au|ca|sg|th|tw|hk|in|ru)$/i

/** Ngày sinh lớn nhất được chọn (đủ 18 tuổi), dạng yyyy-MM-dd. */
function maxDob() {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 18)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Register() {
  const navigate = useNavigate()
  const [f, setF] = useState({ fullName: '', email: '', phone: '', dob: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<0 | 1>(0) // 0 = nhập thông tin, 1 = nhập mã gửi về email
  const [code, setCode] = useState('')
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  function validate() {
    const e: Record<string, string> = {}
    if (f.fullName.trim().length < 2) e.fullName = 'Please enter your full name'
    if (!EMAIL_RE.test(f.email)) e.email = 'Invalid email (for example: name@gmail.com)'
    if (!/^(03|05|07|08|09)\d{8}$/.test(f.phone)) e.phone = 'Phone number must have 10 digits'
    if (!f.dob) e.dob = 'Please enter your date of birth'
    else if (f.dob > maxDob()) e.dob = 'You must be 18 or older to register'
    else if (f.dob < '1900-01-01') e.dob = 'Invalid date of birth'
    if (f.password.length < 8) e.password = 'Password must be at least 8 characters'
    else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Password must contain both letters and digits'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // Bước 1: kiểm tra form rồi gửi mã về email
  async function submit(ev: FormEvent) {
    ev.preventDefault(); setServerError('')
    if (step === 1) return verifyAndRegister()
    if (!validate()) return
    setLoading(true)
    try {
      // Kiểm tra trùng trước: trùng ô nào báo đúng ô đó (trùng cả hai thì báo cả hai), chưa gửi mã
      try {
        await checkAvailable(f.email.trim(), f.phone.trim())
      } catch (err) {
        const fields = errorFields(err)
        const dup: Record<string, string> = {}
        if (fields.email) dup.email = fields.email
        if (fields.phone) dup.phone = fields.phone
        if (Object.keys(dup).length > 0) { setErrors(dup); return }
        throw err
      }
      await sendEmailCode(f.email.trim())
      setStep(1)
    } catch (err) { setServerError(errorMessage(err)) } finally { setLoading(false) }
  }

  // Bước 2: mã đúng thì mới tạo tài khoản
  async function verifyAndRegister() {
    if (!/^\d{6}$/.test(code.trim())) { setServerError('Enter the 6-digit code'); return }
    setLoading(true)
    try {
      const proof = await verifyEmailCode(f.email.trim(), code.trim())
      await register({ fullName: f.fullName, email: f.email, phone: f.phone, password: f.password, dateOfBirth: f.dob, otpProof: proof })
      navigate('/login', { state: { registered: true } })
    } catch (err) { setServerError(errorMessage(err)) } finally { setLoading(false) }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-6 max-w-md space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <img src="/logo.png" alt="Car Rental" className="mx-auto h-20 w-auto" />
      <h1 className="text-center text-xl font-semibold">Create account</h1>
      <p className="text-sm text-slate-500">One account for both renting cars and listing cars for rent.</p>
      {step === 0 ? (
        <>
      <Input label="Full name" value={f.fullName} onChange={set('fullName')} error={errors.fullName} />
      <Input label="Email" type="email" value={f.email} onChange={set('email')} error={errors.email} />
      <Input label="Phone number" value={f.phone} onChange={set('phone')} error={errors.phone} />
      <Input label="Date of birth" type="date" value={f.dob} max={maxDob()} onChange={set('dob')} error={errors.dob} />
      <Input label="Password" type="password" value={f.password} onChange={set('password')} error={errors.password} />
      <Input label="Confirm password" type="password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} />
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">Verification code sent to <b>{f.email}</b>. The code is valid for 5 minutes.</p>
          <Input label="Verification code (6 digits)" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="button" className="text-sm text-brand-600" onClick={() => { setStep(0); setCode(''); setServerError('') }}>Go back and edit details</button>
        </>
      )}
      {serverError && <p className="text-sm text-red-600">{serverError}</p>}
      <Button type="submit" loading={loading} className="w-full">{step === 0 ? 'Send verification code' : 'Confirm and sign up'}</Button>
      <p className="text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="text-brand-600">Sign in</Link></p>
    </form>
  )
}
