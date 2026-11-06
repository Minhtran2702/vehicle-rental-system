import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createVehicle, getCatalog, plateExists } from '../../api/minh'
import type { Catalog } from '../../api/minh'
import { errorMessage, USE_MOCKS } from '../../api/client'
import { ALL_FEATURES } from '../../mocks/minh'
import Button from '../../components/Button'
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
      <Select label="Hãng xe" value={d.brandId} onChange={(e) => { const b = cat.brands.find((x) => x.id === Number(e.target.value)); if (b) set({ ...d, brandId: b.id, brand: b.name }) }}>
        {cat.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </Select>
      <Select label="Loại xe" value={d.categoryId} onChange={(e) => { const c = cat.categories.find((x) => x.id === Number(e.target.value)); if (c) set({ ...d, categoryId: c.id, category: c.name }) }}>
        {cat.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <div className="sm:col-span-2"><Input label="Dòng xe (ví dụ: Vios, CX-5)" value={d.model} onChange={(e) => set({ ...d, model: e.target.value })} error={errors.model} /></div>
      <Input label="Màu xe" value={d.color} onChange={(e) => set({ ...d, color: e.target.value })} />
      <Input label="Số km đã đi" type="number" value={d.mileage} onChange={num('mileage')} error={errors.mileage} />
      <Input label="Biển số" value={d.plate} onChange={(e) => set({ ...d, plate: e.target.value.toUpperCase() })} error={errors.plate} />
      <Input label="Năm sản xuất" type="number" value={d.year} onChange={num('year')} error={errors.year} />
      <Input label="Số chỗ ngồi" type="number" value={d.seats} onChange={num('seats')} error={errors.seats} />
      <Select label="Hộp số" value={d.transmission} onChange={(e) => set({ ...d, transmission: e.target.value as VehicleDraft['transmission'] })}>
        <option value="AUTO">Số tự động</option><option value="MANUAL">Số sàn</option>
      </Select>
      <Select label="Nhiên liệu" value={d.fuel} onChange={(e) => set({ ...d, fuel: e.target.value as VehicleDraft['fuel'] })}>
        <option value="GASOLINE">Xăng</option><option value="DIESEL">Dầu</option><option value="ELECTRIC">Điện</option><option value="HYBRID">Hybrid</option>
      </Select>
      <Input label="Giá thuê / ngày (VNĐ)" type="number" value={d.pricePerDay} onChange={num('pricePerDay')} error={errors.pricePerDay} />
      <Input label="Tiền đặt cọc (VNĐ)" type="number" value={d.deposit} onChange={num('deposit')} error={errors.deposit} />
      <div className="sm:col-span-2"><Textarea label="Mô tả" value={d.description} onChange={(e) => set({ ...d, description: e.target.value })} /></div>
    </div>
  )
}

export function validateDraft(d: VehicleDraft) {
  const e: Record<string, string> = {}
  if (d.model.trim().length < 1) e.model = 'Vui lòng nhập dòng xe'
  if (d.mileage < 0) e.mileage = 'Số km không hợp lệ'
  if (!/^\d{2}[A-Z]{1,2}\d?-\d{3}\.\d{2}$/i.test(d.plate)) e.plate = 'Biển số dạng 51K-123.45'
  if (d.year < 1990 || d.year > new Date().getFullYear() + 1) e.year = 'Năm sản xuất không hợp lệ'
  if (d.seats < 1 || d.seats > 16) e.seats = 'Số chỗ từ 1 đến 16'
  if (d.pricePerDay < 50000) e.pricePerDay = 'Giá tối thiểu 50.000đ'
  if (d.deposit < 0) e.deposit = 'Tiền cọc không hợp lệ'
  else if (d.deposit > d.pricePerDay) e.deposit = 'Tiền cọc không được lớn hơn giá thuê / ngày'
  return e
}

/** Thêm ảnh bằng đường dẫn (link). Dùng khi chạy API thật, vì chưa có API tải file ảnh lên. */
export function ImageUrlAdd({ onAdd }: { onAdd: (url: string) => void }) {
  const [url, setUrl] = useState('')
  function add() {
    const u = url.trim()
    if (!/^https?:\/\/\S+$/i.test(u)) return
    onAdd(u); setUrl('')
  }
  return (
    <div className="flex gap-2">
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Dán link ảnh (https://...)"
        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <Button type="button" variant="secondary" onClick={add}>Thêm</Button>
    </div>
  )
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
        {USE_MOCKS && <Input label="Địa chỉ nhận xe" value={loc.address} onChange={(e) => set({ ...loc, address: e.target.value })} />}
        {USE_MOCKS && <Input label="Tỉnh / Thành phố" value={loc.city} onChange={(e) => set({ ...loc, city: e.target.value })} />}
        <AddressSearch onPick={(lat, lng) => set({ ...loc, lat, lng })} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Vĩ độ" type="number" step="0.0001" value={loc.lat} onChange={(e) => set({ ...loc, lat: Number(e.target.value) })} />
          <Input label="Kinh độ" type="number" step="0.0001" value={loc.lng} onChange={(e) => set({ ...loc, lng: Number(e.target.value) })} />
        </div>
        {USE_MOCKS && <Textarea label="Ghi chú nhận / trả xe" value={loc.pickupNote} onChange={(e) => set({ ...loc, pickupNote: e.target.value })} />}
        {!USE_MOCKS && <p className="text-xs text-slate-500">Hệ thống hiện lưu toạ độ (vĩ độ, kinh độ) của chỗ nhận xe.</p>}
      </div>
      <MapPicker lat={loc.lat} lng={loc.lng} onChange={(lat, lng) => set({ ...loc, lat, lng })} />
    </div>
  )
}

export const emptyDraft: VehicleDraft = {
  name: '', model: '', color: '', mileage: 0, brand: '', brandId: 0, category: '', categoryId: 0, plate: '', year: 2022, seats: 5, transmission: 'AUTO', fuel: 'GASOLINE',
  pricePerDay: 700000, deposit: 500000, description: '', status: 'ACTIVE',
}
export const emptyLoc: VehicleLocation = { address: '', city: 'TP. Hồ Chí Minh', lat: 10.7769, lng: 106.7009, pickupNote: '' }

const STEPS = ['Thông tin', 'Hình ảnh', 'Tiện ích', 'Vị trí']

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

  function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from<File>(e.target.files ?? []).filter((f: File) => f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024)
    setImages((cur) => [...cur, ...files.map((f: File) => URL.createObjectURL(f))].slice(0, 10))
    e.target.value = ''
  }

  async function next() {
    setError('')
    if (step === 0) {
      const e = validateDraft(d)
      // Biển số hợp lệ về dạng thì hỏi server xem đã trùng chưa, trùng thì chặn ngay ở bước 1
      if (!e.plate) {
        setChecking(true)
        try { if (await plateExists(d.plate)) e.plate = 'Biển số đã tồn tại' }
        catch { /* không hỏi được thì bỏ qua, server vẫn kiểm tra lại lúc đăng xe */ }
        finally { setChecking(false) }
      }
      setErrors(e)
      if (Object.keys(e).length) return
    }
    if (USE_MOCKS && step === 1 && images.length < 1) { setError('Cần ít nhất 1 ảnh xe'); return }
    setStep(step + 1)
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    if (USE_MOCKS && !loc.address.trim()) { setError('Vui lòng nhập địa chỉ nhận xe'); return }
    setLoading(true); setError('')
    try { const v = await createVehicle(d, images, features, loc); navigate(`/my-vehicles/${v.id}`) }
    catch (x) {
      const msg = errorMessage(x)
      // Biển số chỉ được server kiểm tra lúc đăng xe, nên nếu trùng thì quay về bước 1 và báo ngay dưới ô Biển số
      if (/biển số/i.test(msg)) { setStep(0); setErrors({ plate: msg }); setError('') } else setError(msg)
    } finally { setLoading(false) }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">Đăng xe cho thuê</h1>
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
            <p className="mb-3 text-sm text-slate-500">{USE_MOCKS ? 'Tải tối đa 10 ảnh (JPG/PNG ≤ 5MB). Ảnh đầu tiên là ảnh bìa.' : 'Tối đa 10 ảnh, dán link ảnh (chưa có tải file lên). Có thể bỏ qua, thêm ảnh sau. Ảnh đầu tiên là ảnh bìa.'}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {images.map((u, i) => (
                <div key={u} className="relative">
                  <img src={u} alt="" className="h-28 w-full rounded-lg object-cover" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-600 px-1.5 text-[10px] text-white">Ảnh bìa</span>}
                  <button type="button" onClick={() => setImages(images.filter((x) => x !== u))} className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-xs text-white">✕</button>
                </div>
              ))}
              {USE_MOCKS && images.length < 10 && (
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-sm text-slate-500 hover:bg-slate-50">
                  <span className="text-2xl">＋</span>Thêm ảnh
                  <input type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
                </label>
              )}
            </div>
            {!USE_MOCKS && images.length < 10 && (
              <div className="mt-3"><ImageUrlAdd onAdd={(u) => setImages((cur) => [...cur, u].slice(0, 10))} /></div>
            )}
          </div>
        )}
        {step === 2 && (<div><p className="mb-3 text-sm text-slate-500">Chọn các tiện ích xe có sẵn.</p><FeaturePicker value={features} onChange={setFeatures} /></div>)}
        {step === 3 && <LocationFields loc={loc} set={setLoc} />}
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>

      <div className="mt-4 flex justify-between">
        <Button type="button" variant="secondary" disabled={step === 0} onClick={() => { setError(''); setStep(step - 1) }}>Quay lại</Button>
        {step < STEPS.length - 1
          ? <Button type="button" loading={checking} onClick={next}>Tiếp tục</Button>
          : <Button type="submit" loading={loading}>Đăng xe</Button>}
      </div>
    </form>
  )
}
