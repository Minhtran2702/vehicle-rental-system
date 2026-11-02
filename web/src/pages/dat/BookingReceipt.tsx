import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Receipt, getReceipt } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

export default function BookingReceipt() {
  const { id } = useParams()
  const [r, setR] = useState<Receipt | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!id) return
    getReceipt(id).then(setR).catch((e) => setErr(errorMessage(e)))
  }, [id])

  if (err) return <div className="mx-auto max-w-xl p-6"><p className="text-red-600">{err}</p><Link to={`/bookings/${id}`} className="text-brand-600 underline">Quay lại đơn</Link></div>
  if (!r) return <div className="p-10"><Spinner /></div>

  const row = (label: string, value: string, bold = false) => (
    <div className={`flex justify-between gap-4 py-1.5 ${bold ? 'font-bold text-brand-900' : ''}`}><span className="text-slate-600">{label}</span><span className="text-right">{value}</span></div>
  )
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-4 flex justify-between print:hidden">
        <Link to={`/bookings/${r.bookingId}`} className="text-sm text-brand-600 underline">← Quay lại đơn</Link>
        <button onClick={() => window.print()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">In / Lưu PDF</button>
      </div>
      <div className="rounded-2xl border bg-white p-8 text-sm print:border-0 print:p-0">
        <div className="flex items-start justify-between border-b pb-4">
          <div><h1 className="text-xl font-bold text-brand-900">BIÊN LAI THANH TOÁN</h1><p className="text-slate-500">Vehicle Rental System</p></div>
          <div className="text-right"><p className="font-mono text-xs">{r.receiptNo}</p><p className="text-slate-500">{fmtTime(r.paidAt)}</p></div>
        </div>
        <div className="grid gap-4 border-b py-4 sm:grid-cols-2">
          <div><p className="text-slate-500">Khách thuê</p><p className="font-medium">{r.customerName}</p><p>{r.customerEmail}</p></div>
          <div><p className="text-slate-500">Chủ xe</p><p className="font-medium">{r.ownerName}</p></div>
        </div>
        <div className="border-b py-4">
          <p className="font-bold">{r.vehicleName} · {r.licensePlate}</p>
          <p className="text-slate-600">Nhận: {fmtTime(r.pickupDatetime)} · {r.pickupLocation}</p>
          <p className="text-slate-600">Trả: {fmtTime(r.returnDatetime)} · {r.returnLocation}</p>
        </div>
        <div className="py-4">
          {row(`Giá thuê (${vnd(r.pricePerDay)} × ${r.totalDays} ngày)`, vnd(r.subtotal))}
          {r.discount > 0 && row(`Giảm giá${r.couponCode ? ' (' + r.couponCode + ')' : ''}`, '-' + vnd(r.discount))}
          {row('Thuế VAT 10%', vnd(r.tax))}
          {row('Tổng thanh toán', vnd(r.totalAmount), true)}
          {r.refundAmount > 0 && row('Đã hoàn lại', vnd(r.refundAmount))}
          {row('Phương thức', r.methodName)}
          {row('Trạng thái', r.status === 'PAID' ? 'Đã thanh toán' : r.status === 'REFUNDED' ? 'Đã hoàn tiền' : r.status)}
        </div>
        <p className="border-t pt-3 text-xs text-slate-500">Tiền cọc {vnd(r.securityDeposit)} do chủ xe thu riêng, không nằm trong biên lai này.</p>
      </div>
    </div>
  )
}
