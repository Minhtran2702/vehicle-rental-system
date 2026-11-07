import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createVehicle, getCatalog, plateExists, uploadCarImage } from '../../api/minh'
import type { Catalog } from '../../api/minh'
import { errorMessage, USE_MOCKS } from '../../api/client'
import { ALL_FEATURES } from '../../mocks/minh'
import Button from '../../components/Button'
import RejectedImages from '../../components/RejectedImages'
import { RejectedImage, toRejected } from '../../lib/carCheck'
import Input from '../../components/Input'
import { Select, Textarea } from '../../components/Field'
import AddressSearch from '../../components/AddressSearch'
import MapPicker from '../../components/MapPicker'
import type { VehicleDraft, VehicleLocation } from '../../types/minh'

/** Thông tin cơ bản của xe – dùng cho form đăng xe (nhiều bước) và tab "Thông tin" khi sửa xe. */
export function VehicleInfoFields({ d, set, errors }: {
  d: VehicleDraft; set: (d: VehicleDraft) => void; errors: Record<string, string>
}) {
  const num = (k: 'year' | 'seats' | 'pricePerDay' | 'deposit' | 'mileage') => (e: ChangeEvent<HTMLInputElement>) => set({ ...d, [k]: Number(e.target.value) })
  // Hãng xe / loại xe lấy từ backend (khi đăng xe mới thì tự chọn mục đầu tiên)
  const [cat, setCat] = useState<Catalog>({ brands: [], categories: [] })
  useEffect(() => {
    getCatalog().then((c) => {
      setCat(c)
      if (!d.brandId || !d.categoryId) {
        set({ ...d, brandId: d.brandId || c.brands[0]?.id || 0, brand: d.brand || c.brands[0]?.name || '',
          categoryId: d.categoryId || c.categories[0]?.id || 0, category: d.category || c.categories[0]?.name || '' })
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Select label="Brand" value={d.brandId} onChange={(e) => { const b = cat.brands.find((x) => x.id === Number(e.target.value)); if (b) set({ ...d, brandId: b.id, brand: b.name }) }}>
        {cat.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </Select>
      <Select label="Category" value={d.categoryId} onChange={(e) => { const c = cat.categories.find((x) => x.id === Number(e.target.value)); if (c) set({ ...d, categoryId: c.id, category: c.name }) }}>
        {cat.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <div className="sm:col-span-2"><Input label="Model (e.g. Vios, CX-5)" value={d.model} onChange={(e) => set({ ...d, model: e.target.value })} error={errors.model} /></div>
      <Input label="Color" value={d.color} onChange={(e) => set({ ...d, color: e.target.value })} />
      <Input label="Mileage" type="number" value={d.mileage} onChange={num('mileage')} error={errors.mileage} />
      <Input label="License plate" value={d.plate} onChange={(e) => set({ ...d, plate: e.target.value.toUpperCase() })} error={errors.plate} />
      <Input label="Year of manufacture" type="number" value={d.year} onChange={num('year')} error={errors.year} />
      <Input label="Number of seats" type="number" value={d.seats} onChange={num('seats')} error={errors.seats} />
      <Select label="Transmission" value={d.transmission} onChange={(e) => set({ ...d, transmission: e.target.value as VehicleDraft['transmission'] })}>
        <option value="AUTO">Automatic</option><option value="MANUAL">Manual</option>
      </Select>
      <Select label="Fuel" value={d.fuel} onChange={(e) => set({ ...d, fuel: e.target.value as VehicleDraft['fuel'] })}>
        <option value="GASOLINE">Gasoline</option><option value="DIESEL">Diesel</option><option value="ELECTRIC">Electric</option><option value="HYBRID">Hybrid</option>
      </Select>
      <Input label="Rental price / day (VND)" type="number" value={d.pricePerDay} onChange={num('pricePerDay')} error={errors.pricePerDay} />
      <Input label="Deposit (VND)" type="number" value={d.deposit} onChange={num('deposit')} error={errors.deposit} />
      <div className="sm:col-span-2"><Textarea label="Description" value={d.description} onChange={(e) => set({ ...d, description: e.target.value })} /></div>
    </div>
  )
}

export function validateDraft(d: VehicleDraft) {
  const e: Record<string, string> = {}
  if (d.model.trim().length < 1) e.model = 'Please enter the model'
  if (d.mileage < 0) e.mileage = 'Invalid mileage'
  if (!/^\d{2}[A-Z]{1,2}\d?-\d{3}\.\d{2}$/i.test(d.plate)) e.plate = 'License plate format, e.g. 51K-123.45'
  if (d.year < 1990 || d.year > new Date().getFullYear() + 1) e.year = 'Invalid year of manufacture'
  if (d.seats < 1 || d.seats > 16) e.seats = 'Seats must be from 1 to 16'
  if (d.pricePerDay < 50000) e.pricePerDay = 'Minimum price is 50,000 VND'
  if (d.deposit < 0) e.deposit = 'Invalid deposit'
  else if (d.deposit > d.pricePerDay) e.deposit = 'Deposit cannot be greater than the daily rental price'
  return e
}

export function FeaturePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (f: string) => onChange(value.includes(f) ? value.filter((x) => x !== f) : [...value, f])
  return (
    <div className="flex flex-wrap gap-2">
      {ALL_FEATURES.map((f) => (
        <button type="button" key={f} onClick={() => toggle(f)}
          className={`rounded-full border px-3 py-1.5 text-sm ${value.includes(f) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'bg-white hover:bg-slate-50'}`}>
          {value.includes(f) ? '✓ ' : ''}{f}
        </button>
      ))}
    </div>
  )
}

export function LocationFields({ loc, set }: { loc: VehicleLocation; set: (l: VehicleLocation) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3">
        {USE_MOCKS && <Input label="Province / City" value={loc.city} onChange={(e) => set({ ...loc, city: e.target.value })} />}
        <AddressSearch onPick={(lat, lng, name) => set({ ...loc, lat, lng, address: name })} />
        <Input label="Pickup address (house number, street)" value={loc.address} maxLength={300} onChange={(e) => set({ ...loc, address: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Latitude" type="number" step="0.0001" value={loc.lat} onChange={(e) => set({ ...loc, lat: Number(e.target.value) })} />
          <Input label="Longitude" type="number" step="0.0001" value={loc.lng} onChange={(e) => set({ ...loc, lng: Number(e.target.value) })} />
        </div>
        {USE_MOCKS && <Textarea label="Pickup / return notes" value={loc.pickupNote} onChange={(e) => set({ ...loc, pickupNote: e.target.value })} />}
      </div>
      <MapPicker lat={loc.lat} lng={loc.lng} onChange={(lat, lng) => set({ ...loc, lat, lng })} />
    </div>
  )
}

export const emptyDraft: VehicleDraft = {
  name: '', model: '', color: '', mileage: 0, brand: '', brandId: 0, category: '', categoryId: 0, plate: '', year: 2022, seats: 5, transmission: 'AUTO', fuel: 'GASOLINE',
  pricePerDay: 700000, deposit: 500000, description: '', status: 'ACTIVE',
}
export const emptyLoc: VehicleLocation = { address: '', city: 'Ho Chi Minh City', lat: 10.7769, lng: 106.7009, pickupNote: '' }

const STEPS = ['Information', 'Photos', 'Features', 'Location']

/** Đăng xe mới: 4 bước. */
export default function VehicleForm() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [d, setD] = useState<VehicleDraft>(emptyDraft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [images, setImages] = useState<string[]>([])
  const [features, setFeatures] = useState<string[]>([])
  const [loc, setLoc] = useState<VehicleLocation>(emptyLoc)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(false)

  const [uploading, setUploading] = useState(false)
  const [rejects, setRejects] = useState<RejectedImage[]>([])
  const [accepted, setAccepted] = useState(0)
  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from<File>(e.target.files ?? [])
    e.target.value = ''
    setUploading(true); setError('')
    const rejected: RejectedImage[] = []
    let ok = 0
    try {
      for (const f of files) {
        if (images.length + ok >= 10) break
        try {
          const url = await uploadCarImage(f)
          setImages((cur) => [...cur, url].slice(0, 10))
          ok++
        } catch (x) { rejected.push(toRejected(f, x)) }
      }
    } finally { setUploading(false); if (rejected.length) { setAccepted(ok); setRejects(rejected) } }
  }

  async function next() {
    setError('')
    if (step === 0) {
      const e = validateDraft(d)
      // Biển số hợp lệ về dạng thì hỏi server xem đã trùng chưa, trùng thì chặn ngay ở bước 1
      if (!e.plate) {
        setChecking(true)
        try { if (await plateExists(d.plate)) e.plate = 'License plate already exists' }
        catch { /* không hỏi được thì bỏ qua, server vẫn kiểm tra lại lúc đăng xe */ }
        finally { setChecking(false) }
      }
      setErrors(e)
      if (Object.keys(e).length) return
    }
    if (USE_MOCKS && step === 1 && images.length < 1) { setError('At least 1 photo of the car is required'); return }
    setStep(step + 1)
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    if (USE_MOCKS && !loc.address.trim()) { setError('Please enter the pickup address'); return }
    setLoading(true); setError('')
    try { const v = await createVehicle(d, images, features, loc); navigate(`/my-vehicles/${v.id}`) }
    catch (x) {
      const msg = errorMessage(x)
      // Biển số chỉ được server kiểm tra lúc đăng xe, nên nếu trùng thì quay về bước 1 và báo ngay dưới ô Biển số
      if (/license plate/i.test(msg)) { setStep(0); setErrors({ plate: msg }); setError('') } else setError(msg)
    } finally { setLoading(false) }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">List a car for rent</h1>
      <ol className="mb-6 flex items-center gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i <= step ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500'}`}>{i + 1}</span>
            <span className={i === step ? 'font-semibold' : 'text-slate-500'}>{s}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-slate-300" />}
          </li>
        ))}
      </ol>

      <div className="rounded-xl border bg-white p-6 shadow-sm">
        {step === 0 && <VehicleInfoFields d={d} set={setD} errors={errors} />}
        {step === 1 && (
          <div>
            <p className="mb-3 text-sm text-slate-500">{USE_MOCKS ? 'Upload up to 10 photos (JPG/PNG ≤ 5MB). The first photo is the cover photo.' : 'Up to 10 photos (JPG/PNG/WebP ≤ 5MB). You can skip this and add photos later. The first photo is the cover photo.'}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {images.map((u, i) => (
                <div key={u} className="relative">
                  <img src={u} alt="" className="h-28 w-full rounded-lg object-cover" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-600 px-1.5 text-[10px] text-white">Cover photo</span>}
                  <button type="button" onClick={() => setImages(images.filter((x) => x !== u))} className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-xs text-white">✕</button>
                </div>
              ))}
              {images.length < 10 && (
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-sm text-slate-500 hover:bg-slate-50">
                  <span className="text-2xl">{uploading ? '…' : '＋'}</span>{uploading ? 'Checking photos...' : 'Add photos'}
                  <input type="file" accept="image/*" multiple className="hidden" disabled={uploading} onChange={onFiles} />
                </label>
              )}
            </div>
            <RejectedImages items={rejects} accepted={accepted} onClose={() => setRejects([])} />
          </div>
        )}
        {step === 2 && (<div><p className="mb-3 text-sm text-slate-500">Choose the features the car has.</p><FeaturePicker value={features} onChange={setFeatures} /></div>)}
        {step === 3 && <LocationFields loc={loc} set={setLoc} />}
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>

      <div className="mt-4 flex justify-between">
        <Button type="button" variant="secondary" disabled={step === 0} onClick={() => { setError(''); setStep(step - 1) }}>Go back</Button>
        {step < STEPS.length - 1
          ? <Button type="button" loading={checking} onClick={next}>Continue</Button>
          : <Button type="submit" loading={loading}>List a car</Button>}
      </div>
    </form>
  )
}
