import { FormEvent, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { errorMessage } from '../api/client'
import Button from '../components/Button'
import Input from '../components/Input'
import Toast from '../components/Toast'

/** Trang đăng nhập mẫu (chạy được với mocks: user@vrs.local / 123456). Minh làm lại đầy đủ ở việc "login". */
export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: string; registered?: boolean; passwordReset?: boolean } }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const u = await login(email, password)
      // Admin luôn vào khu quản trị; người dùng thường quay lại trang đang xem dở (nếu có)
      const from = location.state?.from
      navigate(u.role === 'ADMIN' ? (from?.startsWith('/admin') ? from : '/admin') : (from ?? '/'), { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <img src="/logo.png" alt="Car Rental" className="mx-auto h-20 w-auto" />
      <h1 className="text-center text-xl font-semibold">Sign in</h1>
      {location.state?.registered && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">Registration successful, please sign in.</p>}
      {location.state?.passwordReset && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">Password has been reset, please sign in.</p>}
      <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="text-right"><Link to="/forgot-password" className="text-sm text-brand-600">Forgot password?</Link></div>
      <Button type="submit" loading={loading} className="w-full">Sign in</Button>
      <p className="text-center text-sm text-slate-500">Don't have an account? <Link to="/register" className="text-brand-600">Sign up</Link></p>
      <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or sign in with<span className="h-px flex-1 bg-slate-200" /></div>
      <div className="grid grid-cols-2 gap-3">
        {[['Facebook', '#1877F2', 'f'], ['Google', '#EA4335', 'G']].map(([name, color, ch]) => (
          <button key={name} type="button" onClick={() => setMsg(`Sign in with ${name} is coming soon`)} className="flex items-center justify-center gap-2 rounded-lg border bg-white py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <span className="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: color }}>{ch}</span>{name}
          </button>
        ))}
      </div>
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
    </form>
  )
}
