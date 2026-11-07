import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Receipt, getReceipt } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const dateTime = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

/** Số tiền bằng chữ (tiếng Việt) cho phần "Bằng chữ" của biên lai. */
function moneyWords(n: number): string {
  const d = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']
  const three = (x: number, full: boolean) => {
    const h = Math.floor(x / 100), t = Math.floor((x % 100) / 10), u = x % 10
    const out: string[] = []
    if (h > 0 || full) out.push(d[h] + ' trăm')
    if (t > 1) out.push(d[t] + ' mươi')
    else if (t === 1) out.push('mười')
    else if ((h > 0 || full) && u > 0) out.push('lẻ')
    if (u > 0) out.push(t > 1 && u === 1 ? 'mốt' : t > 0 && u === 5 ? 'lăm' : d[u])
    return out.join(' ')
  }
  n = Math.round(n)
  if (n === 0) return 'Không đồng'
  const units = ['', ' nghìn', ' triệu', ' tỷ']
  const parts: string[] = []
  let i = 0, started = false
  const groups: number[] = []
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000) }
  for (i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue
    parts.push(three(groups[i], started) + units[i])
    started = true
  }
  const s = parts.join(' ').trim() + ' đồng'
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function Party({ title, name, email, phone }: { title: string; name: string | null; email?: string | null; phone?: string | null }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{title}</p>
      <p className="mt-1 text-base font-bold text-brand-900">{name || '—'}</p>
      {phone && <p className="text-slate-600">SĐT: {phone}</p>}
      {email && <p className="break-all text-slate-600">{email}</p>}
    </div>
  )
}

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

  const refunded = r.status === 'REFUNDED' || r.refundAmount > 0
  const paid = r.status === 'PAID'
  const stamp = r.status === 'REFUNDED' ? 'ĐÃ HOÀN TIỀN' : paid ? 'ĐÃ THANH TOÁN' : r.status
  const stampColor = r.status === 'REFUNDED' ? 'border-purple-600 text-purple-600' : 'border-emerald-600 text-emerald-600'
  const net = r.totalAmount - (r.refundAmount || 0)
  const price = Number(r.pricePerDay)

  return (
    <div className="mx-auto max-w-3xl px-2 py-4 sm:px-4">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link to={`/bookings/${r.bookingId}`} className="text-sm font-medium text-brand-600 hover:underline">← Quay lại đơn</Link>
        <button onClick={() => window.print()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow hover:opacity-90">🖨 In / Lưu PDF</button>
      </div>

      <article className="relative overflow-hidden rounded-2xl border bg-white text-sm text-slate-700 shadow-lg print:rounded-none print:border-0 print:shadow-none">
        {/* Dải đầu */}
        <div className="flex items-start justify-between gap-4 bg-brand-900 px-8 py-6 text-white print:bg-brand-900" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Vehicle Rental System</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-wide">BIÊN LAI THANH TOÁN</h1>
            <p className="text-xs text-white/70">Payment receipt</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/70">Số biên lai</p>
            <p className="font-mono text-sm font-bold">{r.receiptNo}</p>
            <p className="mt-1 text-xs text-white/70">Ngày thanh toán</p>
            <p className="font-semibold">{dateTime(r.paidAt)}</p>
          </div>
        </div>
        <div className="h-1.5 bg-road-500" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} />

        <div className="relative px-8 py-6">
          {/* Con dấu */}
          <div className={`pointer-events-none absolute right-8 top-6 -rotate-12 rounded-lg border-4 px-4 py-1 text-lg font-extrabold tracking-widest opacity-80 ${stampColor}`}>{stamp}</div>

          {/* Các bên */}
          <div className="grid gap-6 pr-0 sm:grid-cols-2 sm:pt-14">
            <Party title="Khách thuê xe" name={r.customerName} phone={r.customerPhone} email={r.customerEmail} />
            <Party title="Chủ xe (bên cho thuê)" name={r.ownerName} phone={r.ownerPhone} email={r.ownerEmail} />
          </div>
          <p className="mt-4 text-xs text-slate-500">Mã đơn: <span className="font-mono">#{r.bookingId.slice(0, 8).toUpperCase()}</span></p>

          {/* Thông tin xe */}
          <div className="mt-5 rounded-xl border bg-slate-50 p-4" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-extrabold text-brand-900">{r.vehicleName}</p>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-0.5 font-mono text-sm font-bold text-brand-900">{r.licensePlate}</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">● Nhận xe</p>
                <p className="font-bold text-brand-900">{dateTime(r.pickupDatetime)}</p>
                <p className="text-slate-600">{r.pickupLocation || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-orange-700">● Trả xe</p>
                <p className="font-bold text-brand-900">{dateTime(r.returnDatetime)}</p>
                <p className="text-slate-600">{r.returnLocation || '—'}</p>
              </div>
            </div>
          </div>

          {/* Bảng chi tiết */}
          <table className="mt-5 w-full text-left">
            <thead>
              <tr className="border-b-2 border-brand-900 text-[11px] font-bold uppercase tracking-wider text-brand-900">
                <th className="py-2">Diễn giải</th><th className="py-2 text-right">Đơn giá</th><th className="py-2 text-right">SL</th><th className="py-2 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="[&_td]:border-b [&_td]:py-2.5">
              <tr>
                <td>Thuê xe {r.vehicleName}</td>
                <td className="text-right">{vnd(price)}/ngày</td>
                <td className="text-right">{r.totalDays} ngày</td>
                <td className="text-right font-medium">{vnd(r.subtotal)}</td>
              </tr>
              {r.discount > 0 && (
                <tr><td colSpan={3}>Giảm giá{r.couponCode ? ` (mã ${r.couponCode})` : ''}</td><td className="text-right font-medium text-emerald-700">− {vnd(r.discount)}</td></tr>
              )}
              <tr><td colSpan={3}>Thuế VAT 10%</td><td className="text-right font-medium">{vnd(r.tax)}</td></tr>
            </tbody>
          </table>

          <div className="mt-3 ml-auto w-full max-w-xs space-y-1.5">
            <div className="flex justify-between"><span>Tạm tính</span><span>{vnd(r.subtotal - (r.discount || 0))}</span></div>
            <div className="flex justify-between"><span>VAT 10%</span><span>{vnd(r.tax)}</span></div>
            <div className="flex justify-between rounded-lg bg-brand-900 px-3 py-2 text-base font-extrabold text-white" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
              <span>TỔNG THANH TOÁN</span><span>{vnd(r.totalAmount)}</span>
            </div>
            {refunded && <div className="flex justify-between text-purple-700"><span>Đã hoàn lại</span><span>− {vnd(r.refundAmount)}</span></div>}
            {refunded && <div className="flex justify-between font-bold"><span>Thực thu</span><span>{vnd(net)}</span></div>}
          </div>
          <p className="mt-3 text-xs italic text-slate-500">Bằng chữ: {moneyWords(r.totalAmount)}.</p>

          {/* Thanh toán */}
          <div className="mt-5 grid gap-3 rounded-xl border p-4 sm:grid-cols-3">
            <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Phương thức</p><p className="font-semibold text-brand-900">{r.methodName || '—'}</p></div>
            <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Mã giao dịch</p><p className="break-all font-mono text-xs font-semibold text-brand-900">{r.receiptNo}</p></div>
            <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Trạng thái</p><p className={`font-bold ${r.status === 'REFUNDED' ? 'text-purple-700' : 'text-emerald-700'}`}>{r.status === 'PAID' ? 'Đã thanh toán' : r.status === 'REFUNDED' ? 'Đã hoàn tiền' : r.status}</p></div>
          </div>

          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            Tiền cọc {vnd(r.securityDeposit)} do chủ xe thu riêng khi giao xe, không nằm trong biên lai này.
          </p>

          {/* Chữ ký */}
          <div className="mt-8 grid grid-cols-2 gap-6 text-center">
            <div><p className="font-semibold text-brand-900">Khách thuê xe</p><p className="text-xs text-slate-400">(Ký, ghi rõ họ tên)</p><p className="mt-10 font-medium">{r.customerName}</p></div>
            <div><p className="font-semibold text-brand-900">Chủ xe</p><p className="text-xs text-slate-400">(Ký, ghi rõ họ tên)</p><p className="mt-10 font-medium">{r.ownerName}</p></div>
          </div>
        </div>

        <footer className="border-t bg-slate-50 px-8 py-4 text-center text-xs text-slate-500" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
          <p className="font-semibold text-brand-900">Cảm ơn bạn đã sử dụng Vehicle Rental!</p>
          <p>84A Nguyên Hồng · vehicle-rental@gmail.com · Hỗ trợ 7AM – 10PM</p>
          <p className="mt-1">Biên lai được tạo tự động lúc {fmtTime(r.paidAt)}, có giá trị tham chiếu khi cần đối chiếu giao dịch.</p>
        </footer>
      </article>
    </div>
  )
}
