import { InputHTMLAttributes, forwardRef, useState } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

const Eye = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
)

/** Ô nhập chung. Ô mật khẩu (type="password") tự có nút con mắt để hiện / ẩn mật khẩu. */
const Input = forwardRef<HTMLInputElement, Props>(({ label, error, className = '', type, ...rest }, ref) => {
  const isPw = type === 'password'
  const [show, setShow] = useState(false)
  const cls = `w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-brand-500 ${isPw ? 'pr-11' : ''} ${error ? 'border-red-500' : 'border-slate-300'} ${className}`
  return (
    <label className="block text-sm">
      {label && <span className="mb-1 block font-medium text-slate-700">{label}</span>}
      <span className="relative block">
        <input ref={ref} {...rest} type={isPw && show ? 'text' : type} className={cls} />
        {isPw && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.preventDefault(); setShow((s) => !s) }}
            aria-label={show ? 'Hide password' : 'Show password'}
            title={show ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-brand-600"
          >
            <Eye off={show} />
          </button>
        )}
      </span>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
})
Input.displayName = 'Input'
export default Input
