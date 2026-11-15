import { useEffect } from 'react'
import { RejectedImage } from '../lib/carCheck'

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
                <p className="mt-0.5 text-xs text-red-600">{it.message}</p>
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
