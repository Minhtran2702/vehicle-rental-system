import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { VehicleCard } from '../api/vehicles'
import { fuelLabel, transmissionLabel } from '../api/vehicles'
import HeartButton from './HeartButton'

export const vnd = (n: number) => n.toLocaleString('en-GB') + ' VND'

/** Hình xe đơn giản, hiện khi xe chưa có ảnh hoặc ảnh không tải được. */
export function CarSilhouette({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 200" className={className} aria-hidden="true">
      <path fill="currentColor" d="M20 140 L30 120 Q40 100 80 96 L150 92 Q175 62 215 56 L300 56 Q340 58 365 92 L420 100 Q450 106 456 130 L460 150 Q460 158 450 158 L420 158 A34 34 0 0 0 352 158 L150 158 A34 34 0 0 0 82 158 L30 158 Q20 158 20 148 Z" />
    </svg>
  )
}

export default function CarCard({ v, onUnfavorite }: { v: VehicleCard; onUnfavorite?: () => void }) {
  const [broken, setBroken] = useState(false)
  return (
    <Link to={`/vehicles/${v.id}`} className="group block overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-50 to-brand-100">
        {v.imageUrl && !broken ? (
          <img src={v.imageUrl} alt={v.name} loading="lazy" onError={() => setBroken(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center text-brand-500/40"><CarSilhouette className="w-44 transition duration-500 group-hover:translate-x-3" /></div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-brand-900 shadow-sm">{v.category}</span>
        <span className="absolute right-3 top-3"><HeartButton vehicleId={v.id} onToggle={(on) => { if (!on) onUnfavorite?.() }} /></span>
        {v.availability === 'RENTED' ? (
          <div className="absolute inset-0 flex items-end bg-slate-900/45 p-3">
            <span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-bold text-white shadow">
              Being rented{v.freeFrom ? ` · free from ${new Date(v.freeFrom).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}
            </span>
          </div>
        ) : (
          <span className="absolute bottom-3 left-3 rounded-full bg-brand-900/85 px-2.5 py-0.5 text-xs font-medium text-white">Self-drive</span>
        )}
      </div>
      <div className="p-4">
        <h3 className="truncate text-base font-bold text-brand-900">{v.name}</h3>
        {v.location && <p className="mt-1 truncate text-xs text-slate-500">📍 {v.location}</p>}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
          <span className="rounded bg-slate-100 px-2 py-0.5">{v.seats} seats</span>
          <span className="rounded bg-slate-100 px-2 py-0.5">{transmissionLabel[v.transmission] ?? v.transmission}</span>
          <span className="rounded bg-slate-100 px-2 py-0.5">{fuelLabel[v.fuelType] ?? v.fuelType}</span>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-dashed pt-3">
          <p className="text-sm text-slate-600"><span className="text-road-600">★</span> {v.reviewCount > 0 ? <><b className="text-brand-900">{Number(v.rating).toFixed(1)}</b> <span className="text-slate-400">({v.reviewCount} trips)</span></> : <span className="text-slate-400">New</span>}</p>
          <p className="text-lg font-extrabold text-brand-600">{Math.round(v.pricePerDay / 1000).toLocaleString('en-GB')}K<span className="text-xs font-normal text-slate-500">/day</span></p>
        </div>
      </div>
    </Link>
  )
}
