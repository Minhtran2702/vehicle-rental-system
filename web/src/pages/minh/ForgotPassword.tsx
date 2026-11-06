import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { forgotPassword, resetPassword } from '../../api/minh'
import { errorMessage } from '../../api/client'
import Button from '../../components/Button'
import Input from '../../components/Input'

/** Quên mật khẩu: (1) nhập email nhận mã → (2) nhập mã + mật khẩu mới. */
export default function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState<0 | 1>(0)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(ev: FormEvent) {
    ev.preventDefault(); setError('')
    if (step === 0) {
      setLoading(true)
      try { await forgotPassword(email.trim()); setStep(1) } catch (e) { setError(errorMessage(e)) } finally { setLoading(false) }
      return
    }
    if (!/^\d{6}$/.test(code.trim())) return setError('Nhập mã gồm 6 số')
    if (pw.length < 8) return setError('Mật khẩu tối thiểu 8 ký tự')
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('Mật khẩu cần có cả chữ và số')
    if (pw !== pw2) return setError('Mật khẩu nhập lại không khớp')
    setLoading(true)
    try {
      await resetPassword(email.trim(), code.trim(), pw)
      navigate('/login', { state: { passwordReset: true } })
    } catch (e) { setError(errorMessage(e)) } finally { setLoading(false) }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <h1 className="text-center text-xl font-semibold">Quên mật khẩu</h1>
      {step === 0 ? (
        <>
          <p className="text-sm text-slate-500">Nhập email đã đăng ký, hệ thống sẽ gửi mã xác minh về hộp thư.</p>
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">Nếu <b>{email}</b> đã đăng ký, mã xác minh đã được gửi (hiệu lực 5 phút).</p>
          <Input label="Mã xác minh (6 số)" value={code} onChange={(e) => setCode(e.target.value)} />
          <Input label="Mật khẩu mới" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <Input label="Nhập lại mật khẩu mới" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <button type="button" className="text-sm text-brand-600" onClick={() => { setStep(0); setError('') }}>Đổi email / gửi lại mã</button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" loading={loading} className="w-full">{step === 0 ? 'Gửi mã xác minh' : 'Đặt lại mật khẩu'}</Button>
      <p className="text-center text-sm text-slate-500"><Link to="/login" className="text-brand-600">Quay lại đăng nhập</Link></p>
    </form>
  )
}
