import { useEffect } from 'react'
import { CAR_MIN_PERCENT, RejectedImage } from '../lib/carCheck'

/** Hộp thông báo các ảnh bị từ chối khi tải ảnh xe: ảnh nhỏ, tên file, thanh % giống ô tô so với ngưỡng cần đạt. */
export default function RejectedImages({ items, accepted = 0, onClose }: { items: RejectedImage[]; accepted?: number; onClose: () => void }) {
  useEffect(() => () => items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)), [items])
  if (items.length === 0) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 bg-red-50 px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-xl">🚫</div>
          <div>
            <h3 className="text-base font-extrabold text-red-700">{items.length} photos were not uploaded</h3>
            <p className="text-sm text-red-700/80">The system did not recognize this as a car photo.{accepted > 0 ? ` (${accepted} valid photos were added.)` : ''}</p>
          </div>
        </div>
        <ul className="max-h-72 space-y-3 overflow-y-auto px-5 py-4">
          {items.map((it, i) => (
            <li key={i} className="flex items-center gap-3">
              <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                {it.preview && <img src={it.preview} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{it.name}</p>
                {it.percent != null ? (
                  <>
                    <div className="relative mt-1.5 h-2 rounded-full bg-slate-200">
                      <div className="h-2 rounded-full bg-red-500" style={{ width: `${Math.max(it.percent, 2)}%` }} />
                      <div className="absolute -top-1 h-4 w-0.5 bg-emerald-600" style={{ left: `${CAR_MIN_PERCENT}%` }} title={`Needs at least ${CAR_MIN_PERCENT}%`} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500"><b className="text-red-600">{it.percent}%</b> looks like a car · needs at least <b className="text-emerald-700">{CAR_MIN_PERCENT}%</b></p>
                  </>
                ) : (
                  <p className="mt-0.5 text-xs text-red-600">{it.message}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="border-t bg-slate-50 px-5 py-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-700">Tips for photos to be accepted:</p>
          <p>Photograph the whole car in good light with nothing blocking it, and do not use screenshots or close-ups of small details.</p>
        </div>
        <div className="flex justify-end px-5 py-3">
          <button onClick={onClose} className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:opacity-90">Got it</button>
        </div>
      </div>
    </div>
  )
}
