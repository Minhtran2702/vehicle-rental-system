import { FormEvent, useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

/** Admin: cài đặt hệ thống. Hiện có tỉ lệ hoa hồng nền tảng thu trên mỗi đơn đã thanh toán. */
export default function AdminSettings() {
  const [value, setValue] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { getSettings().then((s) => setValue(String(s.commissionPercent))).catch((e) => setErr(errorMessage(e))) }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try { const s = await saveSettings(Number(value)); setValue(String(s.commissionPercent)); setMsg('Đã lưu cài đặt') }
    catch (x) { setErr(errorMessage(x)) } finally { setSaving(false) }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-5 text-2xl font-extrabold text-brand-900">Cài đặt</h1>
      {value === null ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : (
        <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">Hoa hồng nền tảng (%)</label>
            <input type="number" min={0} max={50} step="0.5" value={value} onChange={(e) => setValue(e.target.value)}
              className="w-40 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
            <p className="mt-2 text-xs text-slate-500">Từ 0 đến 50. Áp dụng khi tính hoa hồng trên số tiền thuê thực thu của mỗi đơn (chủ xe nhận phần còn lại). Số liệu thống kê doanh thu cũng tính lại theo tỉ lệ mới.</p>
          </div>
          <button disabled={saving} className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{saving ? 'Đang lưu…' : 'Lưu'}</button>
        </form>
      )}
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && value !== null && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
