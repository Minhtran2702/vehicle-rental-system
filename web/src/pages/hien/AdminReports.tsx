import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { REPORT_REASONS, VehicleReportRow, PageOf, handleReport, listReports } from '../../api/adminHien'
import { errorMessage } from '../../api/client'
import Button from '../../components/Button'
import { Textarea } from '../../components/Field'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'

const TABS = [{ v: 'PENDING', t: 'Pending' }, { v: 'RESOLVED', t: 'Handled' }, { v: 'DISMISSED', t: 'Dismissed' }, { v: '', t: 'All' }]
const STATUS: Record<string, [string, string]> = {
  PENDING: ['Pending', 'bg-amber-50 text-amber-700'],
  RESOLVED: ['Handled', 'bg-emerald-50 text-emerald-700'],
  DISMISSED: ['Dismissed', 'bg-slate-100 text-slate-600'],
}
type Action = 'HIDE_VEHICLE' | 'RESOLVE' | 'DISMISS'
const ACTION_TITLE: Record<Action, string> = { HIDE_VEHICLE: 'Hide reported vehicle', RESOLVE: 'Mark as handled', DISMISS: 'Dismiss report' }
const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })

/** Admin: xử lý báo cáo xe vi phạm từ người dùng. Có thể ẩn xe, đánh dấu đã xử lý hoặc bỏ qua. */
export default function AdminReports() {
  const [data, setData] = useState<PageOf<VehicleReportRow> | null>(null)
  const [status, setStatus] = useState('PENDING')
  const [page, setPage] = useState(0)
  const [act, setAct] = useState<{ r: VehicleReportRow; action: Action } | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    setData(null)
    listReports({ status, page }).then(setData).catch((e) => setErr(errorMessage(e)))
  }, [status, page])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!act) return
    setBusy(true)
    try {
      const nr = await handleReport(act.r.id, act.action, note.trim())
      // đổi tab "Chờ xử lý" thì dòng vừa xử lý biến khỏi danh sách
      setData((d) => d && { ...d, totalItems: d.totalItems - (status === 'PENDING' ? 1 : 0), items: status === 'PENDING' ? d.items.filter((x) => x.id !== nr.id) : d.items.map((x) => (x.id === nr.id ? nr : x)) })
      setAct(null); setNote(''); setMsg('Report handled')
    } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Report vehicle</h1>
          <p className="text-sm text-slate-500">{data ? `${data.totalItems} reports` : 'Loading…'}</p>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {TABS.map((t) => (
            <button key={t.v} onClick={() => { setStatus(t.v); setPage(0) }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${status === t.v ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900'}`}>{t.t}</button>
          ))}
        </div>
      </div>

      {!data ? (err ? <p className="text-red-600">{err}</p> : <Spinner />) : data.items.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-slate-500">No reports.</div>
      ) : (
        <ul className="space-y-3">
          {data.items.map((r) => {
            const [label, tint] = STATUS[r.status] ?? [r.status, 'bg-slate-100 text-slate-600']
            return (
              <li key={r.id} className="rounded-2xl border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/vehicles/${r.vehicleId}`} className="font-semibold text-brand-900 hover:underline">{r.vehicleName}</Link>
                    <p className="text-sm text-slate-500">Owner: {r.ownerName ?? '—'}{r.vehicleStatus === 'HIDDEN' && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700">Hidden</span>}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tint}`}>{label}</span>
                </div>
                <p className="mt-3 text-sm"><span className="font-semibold text-red-700">{REPORT_REASONS[r.reason] ?? r.reason}</span></p>
                {r.description && <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{r.description}</p>}
                <p className="mt-2 text-xs text-slate-500">Reporter: {r.reporterName ?? '—'} ({r.reporterEmail ?? '—'}) · {fmt(r.createdAt)}</p>
                {r.status !== 'PENDING' && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Handled at {r.handledAt ? fmt(r.handledAt) : '—'}{r.adminNote ? ` · Note: ${r.adminNote}` : ''}</p>
                )}
                {r.status === 'PENDING' && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {r.vehicleStatus !== 'HIDDEN' && <Button variant="danger" onClick={() => { setAct({ r, action: 'HIDE_VEHICLE' }); setNote('') }}>Hide vehicle</Button>}
                    <Button variant="secondary" onClick={() => { setAct({ r, action: 'RESOLVE' }); setNote('') }}>Handled</Button>
                    <Button variant="secondary" onClick={() => { setAct({ r, action: 'DISMISS' }); setNote('') }}>Dismiss</Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Pagination page={data?.page ?? 0} totalPages={data?.totalPages ?? 0} onChange={setPage} />

      <Modal open={!!act} title={act ? ACTION_TITLE[act.action] : ''} onClose={() => setAct(null)}>
        {act && (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-slate-500">
              {act.action === 'HIDE_VEHICLE' ? 'The vehicle will be hidden from the rental listings. The reason will be sent to the owner; the reporter will also be notified of the outcome.' : 'The reporter will be notified of the outcome.'}
            </p>
            <Textarea label={act.action === 'HIDE_VEHICLE' ? 'Reason for hiding the vehicle (required)' : 'Note (optional)'} value={note}
              onChange={(e) => setNote(e.target.value)} maxLength={300} required={act.action === 'HIDE_VEHICLE'} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" type="button" onClick={() => setAct(null)}>Cancel</Button>
              <Button type="submit" variant={act.action === 'HIDE_VEHICLE' ? 'danger' : 'primary'} loading={busy}>Confirm</Button>
            </div>
          </form>
        )}
      </Modal>
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && data && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
