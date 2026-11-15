import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  addImage, uploadCarImage, addMaintenance, deleteMaintenance, getMyVehicle, removeImage, saveFeatures, saveLocation,
  setPrimaryImage, setVehicleStatus, updateVehicle,
} from '../../api/minh'
import { errorMessage } from '../../api/client'
import { getVehicleReviews, VehicleReviews } from '../../api/vehicles'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import DataTable from '../../components/DataTable'
import { vnd } from '../../components/CarCard'
import Input from '../../components/Input'
import { Textarea } from '../../components/Field'
import Modal from '../../components/Modal'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import type { MaintenanceRecord, OwnerVehicle, VehicleDraft, VehicleLocation } from '../../types/minh'
import { FeaturePicker, LocationFields, VehicleInfoFields, validateDraft } from './VehicleForm'
import RejectedImages from '../../components/RejectedImages'
import { RejectedImage, toRejected } from '../../lib/carCheck'

const TABS = ['Information', 'Photos', 'Features', 'Location', 'Reviews'] as const
const statusLabel = { ACTIVE: 'Being rented', INACTIVE: 'Hidden', MAINTENANCE: 'Under maintenance' } as const

export default function VehicleManage() {
  const { id } = useParams()
  const [v, setV] = useState<OwnerVehicle | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>('Information')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { getMyVehicle(id!).then(setV).catch((e) => setErr(errorMessage(e))) }, [id])
  if (!v) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  async function run(fn: () => Promise<OwnerVehicle>, ok: string) {
    try { setV(await fn()); setMsg(ok) } catch (e) { setErr(errorMessage(e)) }
  }

  return (
    <div>
      <Link to="/my-vehicles" className="text-sm text-brand-600">← My vehicles</Link>
      <div className="mb-4 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{v.name}</h1>
          <Badge status={v.status} label={statusLabel[v.status]} />
        </div>
        <select value={v.status} onChange={(e) => run(() => setVehicleStatus(v.id, e.target.value as OwnerVehicle['status']), 'Status changed')}
          className="rounded-lg border px-3 py-2 text-sm">
          <option value="ACTIVE">Being rented</option><option value="INACTIVE">Hide listing</option><option value="MAINTENANCE">Under maintenance</option>
        </select>
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium ${tab === t ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500 hover:text-slate-800'}`}>{t}</button>
        ))}
      </div>

      {tab === 'Information' && <InfoTab v={v} onSave={(d) => run(() => updateVehicle(v.id, d), 'Vehicle information saved')} />}
      {tab === 'Photos' && <ImagesTab v={v} run={run} />}
      {tab === 'Features' && <FeaturesTab v={v} onSave={(f) => run(() => saveFeatures(v.id, f), 'Features saved')} />}
      {tab === 'Location' && <LocationTab v={v} onSave={(l) => run(() => saveLocation(v.id, l), 'Location saved')} />}
      {tab === 'Reviews' && <ReviewsTab v={v} />}

      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}

type Run = (fn: () => Promise<OwnerVehicle>, ok: string) => Promise<void>

function InfoTab({ v, onSave }: { v: OwnerVehicle; onSave: (d: VehicleDraft) => void }) {
  const { id: _i, images: _im, features: _f, location: _l, maintenance: _m, ...initial } = v
  const [d, setD] = useState<VehicleDraft>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  function submit(e: FormEvent) { e.preventDefault(); const er = validateDraft(d); setErrors(er); if (!Object.keys(er).length) onSave(d) }
  return (
    <form onSubmit={submit} className="rounded-xl border bg-white p-6 shadow-sm">
      <VehicleInfoFields d={d} set={setD} errors={errors} />
      <div className="mt-4 flex justify-end"><Button type="submit">Save changes</Button></div>
    </form>
  )
}

function ImagesTab({ v, run }: { v: OwnerVehicle; run: Run }) {
  const [uploading, setUploading] = useState(false)
  const [rejects, setRejects] = useState<RejectedImage[]>([])
  const [accepted, setAccepted] = useState(0)
  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from<File>(e.target.files ?? [])
    e.target.value = ''
    setUploading(true)
    const rejected: RejectedImage[] = []
    let ok = 0
    try {
      for (const f of files) {
        if (v.images.length + ok >= 10) break
        try {
          const url = await uploadCarImage(f)
          await run(() => addImage(v.id, url), 'Photos added')
          ok++
        } catch (x) { rejected.push(toRejected(f, x)) }
      }
    } finally { setUploading(false); if (rejected.length) { setAccepted(ok); setRejects(rejected) } }
  }
  return (
    <div className="rounded-xl border bg-white p-6 shadow-sm">
      <p className="mb-3 text-sm text-slate-500">{v.images.length}/10 photos. Tap "Set as cover photo" to change the first photo shown.</p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {v.images.map((i) => (
          <div key={i.id} className="overflow-hidden rounded-lg border">
            <div className="relative">
              <img src={i.url} alt="" className="h-32 w-full object-cover" />
              {i.isPrimary && <span className="absolute left-1 top-1 rounded bg-brand-600 px-1.5 text-[10px] text-white">Cover photo</span>}
            </div>
            <div className="flex justify-between p-2 text-xs">
              {!i.isPrimary ? <button className="text-brand-600" onClick={() => run(() => setPrimaryImage(v.id, i.id), 'Cover photo changed')}>Set as cover photo</button> : <span />}
              <button className="text-red-600" onClick={() => { if (confirm('Delete this photo?')) run(() => removeImage(v.id, i.id), 'Photo deleted') }}>Delete</button>
            </div>
          </div>
        ))}
        {v.images.length < 10 && (
          <label className="flex h-40 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-sm text-slate-500 hover:bg-slate-50">
            <span className="text-2xl">{uploading ? '…' : '＋'}</span>{uploading ? 'Checking photos...' : 'Add photos'}
            <input type="file" accept="image/*" multiple className="hidden" disabled={uploading} onChange={onFiles} />
          </label>
        )}
      </div>
      <RejectedImages items={rejects} accepted={accepted} onClose={() => setRejects([])} />
    </div>
  )
}

function FeaturesTab({ v, onSave }: { v: OwnerVehicle; onSave: (f: string[]) => void }) {
  const [f, setF] = useState(v.features)
  return (
    <div className="rounded-xl border bg-white p-6 shadow-sm">
      <FeaturePicker value={f} onChange={setF} />
      <div className="mt-4 flex items-center justify-between"><span className="text-sm text-slate-500">Selected {f.length} features</span><Button onClick={() => onSave(f)}>Save features</Button></div>
    </div>
  )
}

function LocationTab({ v, onSave }: { v: OwnerVehicle; onSave: (l: VehicleLocation) => void }) {
  const [l, setL] = useState(v.location)
  return (
    <div className="rounded-xl border bg-white p-6 shadow-sm">
      <LocationFields loc={l} set={setL} />
      <div className="mt-4 flex justify-end"><Button onClick={() => onSave(l)}>Save location</Button></div>
    </div>
  )
}

function ReviewsTab({ v }: { v: OwnerVehicle }) {
  const [data, setData] = useState<VehicleReviews | null>(null)
  const [e, setE] = useState('')
  useEffect(() => { getVehicleReviews(v.id).then(setData).catch((x) => setE(errorMessage(x))) }, [v.id])
  if (e) return <p className="text-red-600">{e}</p>
  if (!data) return <Spinner />
  return (
    <div>
      <p className="mb-3 text-sm text-slate-500">{data.totalReviews} reviews • Average <b>{data.averageRating.toFixed(1)} ★</b></p>
      {data.reviews.length === 0 && <p className="text-slate-500">No reviews yet</p>}
      <div className="space-y-3">
        {data.reviews.map((r) => (
          <div key={r.id} className="rounded-xl border bg-white p-4">
            <div className="flex items-center justify-between text-sm"><b>{r.customerName}</b><span className="text-slate-400">{r.createdAt.slice(0, 10)}</span></div>
            <div className="text-amber-500">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
            {r.comment && <p className="mt-1 text-sm text-slate-700">{r.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}
