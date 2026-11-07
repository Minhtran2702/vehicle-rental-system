import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  addImage, uploadCarImage, addMaintenance, deleteMaintenance, getMyVehicle, removeImage, saveFeatures, saveLocation,
  setPrimaryImage, setVehicleStatus, updateVehicle,
} from '../../api/minh'
import { errorMessage } from '../../api/client'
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

const TABS = ['Information', 'Photos', 'Features', 'Location', 'Maintenance'] as const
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
      {tab === 'Maintenance' && <MaintenanceTab v={v} run={run} />}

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

const TYPES = ['Oil change', 'Brake check', 'Tire replacement', 'Scheduled maintenance', 'Repair', 'Car wash – cleaning', 'Other']

function MaintenanceTab({ v, run }: { v: OwnerVehicle; run: Run }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState<Omit<MaintenanceRecord, 'id'>>({ date: new Date().toISOString().slice(0, 10), type: TYPES[0], cost: 0, note: '' })
  const total = v.maintenance.reduce((s, m) => s + m.cost, 0)

  async function submit(e: FormEvent) { e.preventDefault(); await run(() => addMaintenance(v.id, f), 'Maintenance record added'); setOpen(false) }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-slate-500">{v.maintenance.length} maintenance records • Total cost <b>{vnd(total)}</b></p>
        <Button onClick={() => setOpen(true)}>+ Add record</Button>
      </div>
      <DataTable
        rows={v.maintenance} rowKey={(m) => m.id} empty="No maintenance history yet"
        columns={[
          { header: 'Date', render: (m) => m.date },
          { header: 'Item', render: (m) => m.type },
          { header: 'Costs', render: (m) => vnd(m.cost) },
          { header: 'Note', render: (m) => m.note || '—' },
          { header: '', render: (m) => <button className="text-sm text-red-600" onClick={() => { if (confirm('Delete this record?')) run(() => deleteMaintenance(v.id, m.id), 'Record deleted') }}>Delete</button> },
        ]}
      />
      <Modal open={open} title="Add maintenance record" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
            <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Item</span>
              <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <Input label="Cost (VND)" type="number" value={f.cost} onChange={(e) => setF({ ...f, cost: Number(e.target.value) })} />
          </div>
          <Textarea label="Note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Save</Button></div>
        </form>
      </Modal>
    </div>
  )
}
