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
    if (!/^\d{6}$/.test(code.trim())) return setError('Enter the 6-digit code')
    if (pw.length < 8) return setError('Password must be at least 8 characters')
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('Password must contain both letters and digits')
    if (pw !== pw2) return setError('Passwords do not match')
    setLoading(true)
    try {
      await resetPassword(email.trim(), code.trim(), pw)
      navigate('/login', { state: { passwordReset: true } })
    } catch (e) { setError(errorMessage(e)) } finally { setLoading(false) }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <h1 className="text-center text-xl font-semibold">Forgot password</h1>
      {step === 0 ? (
        <>
          <p className="text-sm text-slate-500">Enter your registered email and we will send a verification code to your inbox.</p>
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">If <b>{email}</b> is registered, a verification code has been sent (valid for 5 minutes).</p>
          <Input label="Verification code (6 digits)" value={code} onChange={(e) => setCode(e.target.value)} />
          <Input label="New password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <Input label="Confirm new password" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <button type="button" className="text-sm text-brand-600" onClick={() => { setStep(0); setError('') }}>Change email / resend code</button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" loading={loading} className="w-full">{step === 0 ? 'Send verification code' : 'Reset password'}</Button>
      <p className="text-center text-sm text-slate-500"><Link to="/login" className="text-brand-600">Back to sign in</Link></p>
    </form>
  )
}
