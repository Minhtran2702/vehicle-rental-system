import HeartButton from '../../components/HeartButton'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { VehicleDetail as Detail, VehicleReviews, fuelLabel, getVehicle, getVehicleReviews, transmissionLabel } from '../../api/vehicles'
import { REPORT_REASONS, reportVehicle } from '../../api/adminHien'
import Button from '../../components/Button'
import Modal from '../../components/Modal'
import Toast from '../../components/Toast'
import { Select, Textarea } from '../../components/Field'
import { Availability, checkAvailability } from '../../api/dat'
import { errorMessage } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { CarSilhouette, vnd } from '../../components/CarCard'
import Spinner from '../../components/Spinner'
import StarRating from '../../components/StarRating'

const fmt = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

/** Trang chi tiết xe: ảnh, thông số, tiện ích, vị trí, chủ xe, đánh giá và nút "Đặt xe". */
export default function VehicleDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const { user } = useAuth()
  const [v, setV] = useState<Detail | null>(null)
  const [reviews, setReviews] = useState<VehicleReviews | null>(null)
  const [avail, setAvail] = useState<Availability | null>(null)
  const [err, setErr] = useState('')
  const [shot, setShot] = useState(0)
  const [reportOpen, setReportOpen] = useState(false)
  const [rp, setRp] = useState({ reason: 'FAKE_INFO', description: '' })
  const [rpBusy, setRpBusy] = useState(false)
  const [toast, setToast] = useState<{ text: string; type: 'ok' | 'error' } | null>(null)
  const [broken, setBroken] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!id) return
    setV(null); setErr(''); setShot(0)
    getVehicle(id).then(setV).catch((e) => setErr(errorMessage(e)))
    getVehicleReviews(id).then(setReviews).catch(() => {})
    checkAvailability(id).then(setAvail).catch(() => {})
  }, [id])

  // Vào từ thông báo "có đánh giá mới" (#reviews): đợi xe + đánh giá tải xong rồi kéo xuống phần đánh giá
  useEffect(() => {
    if (hash !== '#reviews' || !v || !reviews) return
    const t = setTimeout(() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    return () => clearTimeout(t)
  }, [hash, v, reviews])

  async function submitReport(e: React.FormEvent) {
    e.preventDefault()
    setRpBusy(true)
    try {
      await reportVehicle(v!.id, rp.reason, rp.description)
      setReportOpen(false); setRp({ reason: 'FAKE_INFO', description: '' })
      setToast({ text: 'Đã gửi báo cáo, cảm ơn bạn', type: 'ok' })
    } catch (x) { setToast({ text: errorMessage(x), type: 'error' }) } finally { setRpBusy(false) }
  }

  if (err) return (
    <div className="mx-auto max-w-lg rounded-2xl border bg-white p-8 text-center">
      <p className="font-semibold text-slate-700">{err}</p>
      <Link to="/vehicles" className="mt-4 inline-block text-sm font-semibold text-brand-600 hover:underline">← Về danh sách xe</Link>
    </div>
  )
  if (!v) return <Spinner />

  const mine = !!user && v.owner?.id === user.id
  const canBook = v.status === 'ACTIVE' && !mine
  const main = v.images[shot]
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews?.reviews.filter((r) => r.rating === n).length ?? 0 }))
  const maxC = Math.max(1, ...dist.map((d) => d.c))
  const loc = v.location
  const mapSrc = loc ? `https://www.openstreetmap.org/export/embed.html?bbox=${loc.longitude - 0.01}%2C${loc.latitude - 0.006}%2C${loc.longitude + 0.01}%2C${loc.latitude + 0.006}&layer=mapnik&marker=${loc.latitude}%2C${loc.longitude}` : ''

  return (
    <div>
      <Link to="/vehicles" className="text-sm font-medium text-brand-600 hover:underline">← Tất cả xe</Link>
      <div className="mt-3 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {/* Thư viện ảnh */}
          <section>
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-brand-50 to-brand-100">
              {main && !broken[main.imageUrl] ? (
                <img src={main.imageUrl} alt={v.name} onError={() => setBroken((b) => ({ ...b, [main.imageUrl]: true }))} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-brand-500/40"><CarSilhouette className="w-64" /></div>
              )}
              <span className="absolute left-3 top-3 rounded bg-white/95 px-2 py-0.5 text-xs font-semibold text-brand-900">{v.category}</span>
            </div>
            {v.images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {v.images.map((im, i) => (
                  <button key={im.id} onClick={() => setShot(i)} aria-label={`Ảnh ${i + 1}`}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 bg-brand-50 ${i === shot ? 'border-road-500' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                    {!broken[im.imageUrl] && <img src={im.imageUrl} alt="" onError={() => setBroken((b) => ({ ...b, [im.imageUrl]: true }))} className="h-full w-full object-cover" />}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-3xl font-extrabold text-brand-900">{v.name} <span className="text-xl font-semibold text-slate-400">{v.year}</span></h1>
              <HeartButton vehicleId={v.id} withLabel />
            </div>
            <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
              <StarRating value={Math.round(v.rating)} size="text-base" />
              {v.reviewCount > 0 ? <span>{Number(v.rating).toFixed(1)} ({v.reviewCount} đánh giá)</span> : <span className="text-slate-400">Chưa có đánh giá</span>}
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ['Số chỗ', `${v.seats} chỗ`], ['Hộp số', transmissionLabel[v.transmission] ?? v.transmission],
                ['Nhiên liệu', fuelLabel[v.fuelType] ?? v.fuelType], ['Đời xe', String(v.year)],
                ['Đã đi', `${v.mileage.toLocaleString('vi-VN')} km`], ['Màu xe', v.color ?? 'Không rõ'],
              ].map(([k, val]) => (
                <div key={k} className="rounded-xl border bg-white p-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 font-semibold text-brand-900">{val}</dd></div>
              ))}
            </dl>
          </section>

          {v.description && <section><h2 className="mb-2 text-lg font-bold text-brand-900">Mô tả</h2><p className="whitespace-pre-line text-slate-700">{v.description}</p></section>}

          {v.features.length > 0 && (
            <section><h2 className="mb-2 text-lg font-bold text-brand-900">Tiện ích</h2>
              <div className="flex flex-wrap gap-2">{v.features.map((f) => <span key={f} className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-900">{f}</span>)}</div>
            </section>
          )}

          <section>
            <h2 className="mb-2 text-lg font-bold text-brand-900">Vị trí nhận xe</h2>
            {loc ? (
              <>
                {loc.address && <p className="mb-2 text-slate-700">{loc.address}</p>}
                <iframe title="Vị trí xe" src={mapSrc} className="h-64 w-full rounded-2xl border" loading="lazy" />
                <a href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">Mở bằng Google Maps</a>
              </>
            ) : <p className="text-sm text-slate-500">Chủ xe chưa cập nhật vị trí. Bạn có thể hẹn nơi nhận xe với chủ xe khi đặt.</p>}
          </section>

          {user && v.owner?.id !== user.id && (
            <button onClick={() => setReportOpen(true)} className="text-sm text-slate-500 hover:text-red-600 hover:underline">⚑ Báo cáo xe này</button>
          )}

          <section id="reviews" className="scroll-mt-24">
            <h2 className="mb-3 text-lg font-bold text-brand-900">Đánh giá</h2>
            {!reviews || reviews.totalReviews === 0 ? <p className="text-sm text-slate-500">Xe chưa có đánh giá nào.</p> : (
              <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
                <div>
                  <p className="text-4xl font-extrabold text-brand-900">{reviews.averageRating.toFixed(1)}</p>
                  <StarRating value={Math.round(reviews.averageRating)} size="text-lg" />
                  <p className="mt-1 text-sm text-slate-500">{reviews.totalReviews} đánh giá</p>
                  <div className="mt-3 space-y-1">
                    {dist.map((d) => (
                      <div key={d.n} className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="w-3">{d.n}</span><span className="text-amber-400">★</span>
                        <div className="h-2 flex-1 overflow-hidden rounded bg-slate-200"><div className="h-full bg-amber-400" style={{ width: `${(d.c / maxC) * 100}%` }} /></div>
                        <span className="w-4 text-right">{d.c}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <ul className="space-y-3">
                  {reviews.reviews.map((r) => (
                    <li key={r.id} className="rounded-xl border bg-white p-4">
                      <div className="flex items-center justify-between"><span className="font-semibold text-brand-900">{r.customerName}</span><span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleDateString('vi-VN')}</span></div>
                      <StarRating value={r.rating} size="text-sm" />
                      {r.comment && <p className="mt-1.5 text-sm text-slate-700">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Hộp đặt xe */}
        <aside className="self-start rounded-2xl border bg-white p-5 shadow-sm lg:sticky lg:top-20">
          <p className="text-3xl font-extrabold text-brand-900">{vnd(v.pricePerDay)}<span className="text-sm font-normal text-slate-500"> / ngày</span></p>
          <p className="mt-1 text-sm text-slate-600">Tiền đặt cọc: <b>{vnd(v.securityDeposit)}</b></p>

          {canBook ? (
            <button onClick={() => navigate(`/book/${v.id}`)} className="mt-5 w-full rounded-lg bg-road-500 px-5 py-3 font-bold text-brand-900 shadow-md transition hover:-translate-y-0.5 hover:bg-road-400">Đặt xe</button>
          ) : (
            <p className="mt-5 rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
              {mine ? <>Đây là xe của bạn. <Link to={`/my-vehicles/${v.id}`} className="font-semibold text-brand-600 hover:underline">Quản lý xe</Link></>
                : v.status === 'MAINTENANCE' ? 'Xe đang bảo dưỡng, tạm thời chưa nhận khách.' : 'Xe hiện không cho thuê.'}
            </p>
          )}
          {!user && canBook && <p className="mt-2 text-center text-xs text-slate-500">Bạn sẽ được chuyển sang trang đăng nhập trước khi đặt.</p>}

          {avail && avail.busy.length > 0 && (
            <div className="mt-5 border-t pt-4">
              <p className="mb-2 text-sm font-semibold text-slate-700">Lịch xe đã có người đặt</p>
              <ul className="space-y-1 text-sm text-slate-600">{avail.busy.slice(0, 5).map((b, i) => <li key={i}>{fmt(b.from)} → {fmt(b.to)}</li>)}</ul>
            </div>
          )}

          {v.owner && (
            <div className="mt-5 flex items-center gap-3 border-t pt-4">
              <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-bold text-brand-900">
                {v.owner.avatarUrl ? <img src={v.owner.avatarUrl} alt="" className="h-full w-full object-cover" /> : v.owner.name.charAt(0).toUpperCase()}
              </div>
              <div><p className="text-xs text-slate-500">Chủ xe</p><p className="font-semibold text-brand-900">{v.owner.name}</p></div>
            </div>
          )}
        </aside>
      </div>

      <Modal open={reportOpen} title="Báo cáo xe vi phạm" onClose={() => setReportOpen(false)}>
        <form onSubmit={submitReport} className="space-y-3">
          <Select label="Lý do" value={rp.reason} onChange={(e) => setRp({ ...rp, reason: e.target.value })}>
            {Object.entries(REPORT_REASONS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </Select>
          <Textarea label={rp.reason === 'OTHER' ? 'Mô tả (bắt buộc)' : 'Mô tả thêm (không bắt buộc)'} value={rp.description}
            onChange={(e) => setRp({ ...rp, description: e.target.value })} maxLength={1000} required={rp.reason === 'OTHER'} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setReportOpen(false)}>Hủy</Button>
            <Button type="submit" loading={rpBusy}>Gửi báo cáo</Button>
          </div>
        </form>
      </Modal>
      {toast && <Toast text={toast.text} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  )
}
