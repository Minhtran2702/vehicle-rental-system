import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Receipt, getReceipt } from '../../api/dat'
import { errorMessage } from '../../api/client'
import Spinner from '../../components/Spinner'
import { vnd } from '../../components/CarCard'
import { fmtTime } from './Bookings'

const dateTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

/** Amount in English words for the "In words" line of the receipt. */
function moneyWords(n: number): string {
  const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
  const three = (x: number): string => {
    const h = Math.floor(x / 100), r = x % 100
    const out: string[] = []
    if (h > 0) out.push(ones[h] + ' hundred')
    if (r > 0) out.push(r < 20 ? ones[r] : tens[Math.floor(r / 10)] + (r % 10 ? '-' + ones[r % 10] : ''))
    return out.join(' ')
  }
  n = Math.round(n)
  if (n === 0) return 'Zero dong'
  const units = ['', ' thousand', ' million', ' billion']
  const groups: number[] = []
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000) }
  const parts: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue
    parts.push(three(groups[i]) + units[i])
  }
  const s = parts.join(' ').trim() + ' dong'
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function Party({ title, name, email, phone }: { title: string; name: string | null; email?: string | null; phone?: string | null }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{title}</p>
      <p className="mt-1 text-base font-bold text-brand-900">{name || '—'}</p>
      {phone && <p className="text-slate-600">Tel: {phone}</p>}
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

  if (err) return <div className="mx-auto max-w-xl p-6"><p className="text-red-600">{err}</p><Link to={`/bookings/${id}`} className="text-brand-600 underline">Back to booking</Link></div>
  if (!r) return <div className="p-10"><Spinner /></div>

  const refunded = r.status === 'REFUNDED' || r.refundAmount > 0
  const paid = r.status === 'PAID'
  const stamp = r.status === 'REFUNDED' ? 'REFUNDED' : paid ? 'PAID' : r.status
  const stampColor = r.status === 'REFUNDED' ? 'border-purple-600 text-purple-600' : 'border-emerald-600 text-emerald-600'
  const net = r.totalAmount - (r.refundAmount || 0)
  const price = Number(r.pricePerDay)

  return (
    <div className="mx-auto max-w-3xl px-2 py-4 sm:px-4">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link to={`/bookings/${r.bookingId}`} className="text-sm font-medium text-brand-600 hover:underline">← Back to booking</Link>
        <button onClick={() => window.print()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow hover:opacity-90">🖨 Print / Save PDF</button>
      </div>

      <article className="relative overflow-hidden rounded-2xl border bg-white text-sm text-slate-700 shadow-lg print:rounded-none print:border-0 print:shadow-none">
        {/* Dải đầu */}
        <div className="flex items-start justify-between gap-4 bg-brand-900 px-8 py-6 text-white print:bg-brand-900" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Vehicle Rental System</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-wide">PAYMENT RECEIPT</h1>
            <p className="text-xs text-white/70">Payment receipt</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/70">Receipt no.</p>
            <p className="font-mono text-sm font-bold">{r.receiptNo}</p>
            <p className="mt-1 text-xs text-white/70">Payment date</p>
            <p className="font-semibold">{dateTime(r.paidAt)}</p>
          </div>
        </div>
        <div className="h-1.5 bg-road-500" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} />

        <div className="relative px-8 py-6">
          {/* Con dấu */}
          <div className={`pointer-events-none absolute right-8 top-6 -rotate-12 rounded-lg border-4 px-4 py-1 text-lg font-extrabold tracking-widest opacity-80 ${stampColor}`}>{stamp}</div>

          {/* Các bên */}
          <div className="grid gap-6 pr-0 sm:grid-cols-2 sm:pt-14">
            <Party title="Customer" name={r.customerName} phone={r.customerPhone} email={r.customerEmail} />
            <Party title="Owner (lessor)" name={r.ownerName} phone={r.ownerPhone} email={r.ownerEmail} />
          </div>
          <p className="mt-4 text-xs text-slate-500">Booking ID: <span className="font-mono">#{r.bookingId.slice(0, 8).toUpperCase()}</span></p>

          {/* Thông tin xe */}
          <div className="mt-5 rounded-xl border bg-slate-50 p-4" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-extrabold text-brand-900">{r.vehicleName}</p>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-0.5 font-mono text-sm font-bold text-brand-900">{r.licensePlate}</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">● Pickup</p>
                <p className="font-bold text-brand-900">{dateTime(r.pickupDatetime)}</p>
                <p className="text-slate-600">{r.pickupLocation || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-orange-700">● Return</p>
                <p className="font-bold text-brand-900">{dateTime(r.returnDatetime)}</p>
                <p className="text-slate-600">{r.returnLocation || '—'}</p>
              </div>
            </div>
          </div>

          {/* Bảng chi tiết */}
          <table className="mt-5 w-full text-left">
            <thead>
              <tr className="border-b-2 border-brand-900 text-[11px] font-bold uppercase tracking-wider text-brand-900">
                <th className="py-2">Description</th><th className="py-2 text-right">Unit price</th><th className="py-2 text-right">SL</th><th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="[&_td]:border-b [&_td]:py-2.5">
              <tr>
                <td>Car rental {r.vehicleName}</td>
                <td className="text-right">{vnd(price)}/day</td>
                <td className="text-right">{r.totalDays} days</td>
                <td className="text-right font-medium">{vnd(r.subtotal)}</td>
              </tr>
              {r.discount > 0 && (
                <tr><td colSpan={3}>Discount{r.couponCode ? ` (code ${r.couponCode})` : ''}</td><td className="text-right font-medium text-emerald-700">− {vnd(r.discount)}</td></tr>
              )}
              <tr><td colSpan={3}>VAT 10%</td><td className="text-right font-medium">{vnd(r.tax)}</td></tr>
            </tbody>
          </table>

          <div className="mt-3 ml-auto w-full max-w-xs space-y-1.5">
            <div className="flex justify-between"><span>Estimate</span><span>{vnd(r.subtotal - (r.discount || 0))}</span></div>
            <div className="flex justify-between"><span>VAT 10%</span><span>{vnd(r.tax)}</span></div>
            <div className="flex justify-between rounded-lg bg-brand-900 px-3 py-2 text-base font-extrabold text-white" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
              <span>TOTAL PAID</span><span>{vnd(r.totalAmount)}</span>
            </div>
            {refunded && <div className="flex justify-between text-purple-700"><span>Refunded</span><span>− {vnd(r.refundAmount)}</span></div>}
            {refunded && <div className="flex justify-between font-bold"><span>Net received</span><span>{vnd(net)}</span></div>}
          </div>
          <p className="mt-3 text-xs italic text-slate-500">In words: {moneyWords(r.totalAmount)}.</p>

          {/* Thanh toán */}
          <div className="mt-5 grid gap-3 rounded-xl border p-4 sm:grid-cols-3">
            <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Method</p><p className="font-semibold text-brand-900">{r.methodName || '—'}</p></div>
            <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Transaction ID</p><p className="break-all font-mono text-xs font-semibold text-brand-900">{r.receiptNo}</p></div>
            <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</p><p className={`font-bold ${r.status === 'REFUNDED' ? 'text-purple-700' : 'text-emerald-700'}`}>{r.status === 'PAID' ? 'Paid' : r.status === 'REFUNDED' ? 'Refunded' : r.status}</p></div>
          </div>

          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            Deposit {vnd(r.securityDeposit)} is collected separately by the owner at handover and is not included in this receipt.
          </p>

          {/* Chữ ký */}
          <div className="mt-8 grid grid-cols-2 gap-6 text-center">
            <div><p className="font-semibold text-brand-900">Customer</p><p className="text-xs text-slate-400">(Signature and full name)</p><p className="mt-10 font-medium">{r.customerName}</p></div>
            <div><p className="font-semibold text-brand-900">Owner</p><p className="text-xs text-slate-400">(Signature and full name)</p><p className="mt-10 font-medium">{r.ownerName}</p></div>
          </div>
        </div>

        <footer className="border-t bg-slate-50 px-8 py-4 text-center text-xs text-slate-500" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
          <p className="font-semibold text-brand-900">Thank you for using Vehicle Rental!</p>
          <p>84A Nguyên Hồng · vehicle-rental@gmail.com · Support 7AM – 10PM</p>
          <p className="mt-1">This receipt was generated automatically at {fmtTime(r.paidAt)}and can be used for reference when reconciling transactions.</p>
        </footer>
      </article>
    </div>
  )
}
