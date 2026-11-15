import { FormEvent, useEffect, useState } from 'react'
import { Coupon, CouponInput, adminCoupons, createCoupon, setCouponActive, updateCoupon } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Modal from '../../components/Modal'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import { vnd } from '../../components/CarCard'

const day = (iso: string) => iso.slice(0, 10)
/** Trạng thái hiển thị: tắt tay, hết lượt, hết hạn, chưa đến ngày bắt đầu hoặc đang bật. */
function couponState(c: Coupon): { status: string; label: string } {
  const now = new Date()
  if (!c.active) return { status: 'INACTIVE', label: 'Off' }
  if (c.usedCount >= c.usageLimit) return { status: 'INACTIVE', label: 'Used up' }
  if (now > new Date(c.validTo)) return { status: 'INACTIVE', label: 'Expired' }
  if (now < new Date(c.validFrom)) return { status: 'PENDING', label: 'Not started' }
  return { status: 'ACTIVE', label: 'On' }
}
const empty = (): CouponInput => {
  const from = new Date().toISOString().slice(0, 10)
  const to = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10)
  return { code: '', description: '', discountType: 'PERCENT', discountValue: 10, maxDiscount: 200000, minOrderAmount: 500000, usageLimit: 100, validFrom: from, validTo: to }
}

/** Admin: quản lý chính sách coupon (thêm, sửa, bật / tắt). */
export default function AdminCoupons() {
  const [items, setItems] = useState<Coupon[] | null>(null)
  const [editing, setEditing] = useState<{ id: number | null; form: CouponInput } | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = () => adminCoupons().then(setItems).catch((e) => setErr(errorMessage(e)))
  useEffect(() => { load() }, [])
  if (!items) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    const f = editing.form
    const body = { ...f, validFrom: `${day(f.validFrom)}T00:00:00`, validTo: `${day(f.validTo)}T23:59:59`, maxDiscount: f.discountType === 'PERCENT' ? f.maxDiscount : null }
    try {
      if (editing.id) await updateCoupon(editing.id, body); else await createCoupon(body)
      setEditing(null); setMsg('Coupon saved'); load()
    } catch (x) { setErr(errorMessage(x)) }
  }
  async function toggle(c: Coupon) {
    try { await setCouponActive(c.id, !c.active); load() } catch (x) { setErr(errorMessage(x)) }
  }
  const set = (k: keyof CouponInput, v: string | number | null) => setEditing((cur) => (cur ? { ...cur, form: { ...cur.form, [k]: v } } : cur))
  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Coupons</h1>
        <Button onClick={() => setEditing({ id: null, form: empty() })}>Add coupon</Button>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Code</th><th className="p-3">Discount</th><th className="p-3">Minimum order</th><th className="p-3">Used</th><th className="p-3">Validity</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="p-3"><p className="font-bold">{c.code}</p><p className="text-xs text-slate-500">{c.description}</p></td>
                <td className="p-3">{c.discountType === 'PERCENT' ? `${c.discountValue}%${c.maxDiscount ? ` (up to ${vnd(c.maxDiscount)})` : ''}` : vnd(c.discountValue)}</td>
                <td className="p-3">{vnd(c.minOrderAmount)}</td>
                <td className="p-3">{c.usedCount}/{c.usageLimit}</td>
                <td className="p-3 text-slate-600">{day(c.validFrom)} → {day(c.validTo)}</td>
                <td className="p-3"><Badge status={couponState(c).status} label={couponState(c).label} /></td>
                <td className="space-x-2 p-3 text-right">
                  <Button variant="secondary" onClick={() => setEditing({ id: c.id, form: { code: c.code, description: c.description ?? '', discountType: c.discountType, discountValue: c.discountValue, maxDiscount: c.maxDiscount, minOrderAmount: c.minOrderAmount, usageLimit: c.usageLimit, validFrom: c.validFrom, validTo: c.validTo } })}>Edit</Button>
                  <Button variant={c.active ? 'danger' : 'primary'} onClick={() => toggle(c)}>{c.active ? 'Turn off' : 'Turn on'}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} title={editing?.id ? 'Edit coupon' : 'Add coupon'} onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={save} className="space-y-3 text-sm">
            <label className="block"><span className="mb-1 block font-medium">Code</span><input className={input} required value={editing.form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} /></label>
            <label className="block"><span className="mb-1 block font-medium">Description</span><input className={input} value={editing.form.description ?? ''} onChange={(e) => set('description', e.target.value)} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="mb-1 block font-medium">Discount type</span>
                <select className={input} value={editing.form.discountType} onChange={(e) => set('discountType', e.target.value)}><option value="PERCENT">Percentage</option><option value="FIXED">Fixed amount</option></select></label>
              <label className="block"><span className="mb-1 block font-medium">Discount</span><input className={input} type="number" min="1" required value={editing.form.discountValue} onChange={(e) => set('discountValue', Number(e.target.value))} /></label>
              {editing.form.discountType === 'PERCENT' && <label className="block"><span className="mb-1 block font-medium">Maximum discount (VND)</span><input className={input} type="number" min="0" value={editing.form.maxDiscount ?? 0} onChange={(e) => set('maxDiscount', Number(e.target.value))} /></label>}
              <label className="block"><span className="mb-1 block font-medium">Minimum order (VND)</span><input className={input} type="number" min="0" required value={editing.form.minOrderAmount} onChange={(e) => set('minOrderAmount', Number(e.target.value))} /></label>
              <label className="block"><span className="mb-1 block font-medium">Number of uses</span><input className={input} type="number" min="1" required value={editing.form.usageLimit} onChange={(e) => set('usageLimit', Number(e.target.value))} /></label>
              <label className="block"><span className="mb-1 block font-medium">From date</span><input className={input} type="date" required value={day(editing.form.validFrom)} onChange={(e) => set('validFrom', e.target.value)} /></label>
              <label className="block"><span className="mb-1 block font-medium">To date</span><input className={input} type="date" required value={day(editing.form.validTo)} onChange={(e) => set('validTo', e.target.value)} /></label>
            </div>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit">Save</Button></div>
          </form>
        )}
      </Modal>
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
