import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteVehicle, listMyVehicles, setVehicleStatus } from '../../api/minh'
import { errorMessage } from '../../api/client'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Spinner from '../../components/Spinner'
import Toast from '../../components/Toast'
import { vnd } from '../../components/CarCard'
import type { OwnerVehicle, VehicleStatus } from '../../types/minh'

const statusLabel: Record<VehicleStatus, string> = { ACTIVE: 'Being rented', INACTIVE: 'Hidden', MAINTENANCE: 'Under maintenance' }

export default function MyVehicles() {
  const [items, setItems] = useState<OwnerVehicle[] | null>(null)
  const [filter, setFilter] = useState<'ALL' | VehicleStatus>('ALL')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { listMyVehicles().then(setItems).catch((e) => setErr(errorMessage(e))) }, [])
  if (!items) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  const shown = filter === 'ALL' ? items : items.filter((v) => v.status === filter)

  async function toggle(v: OwnerVehicle) {
    const next: VehicleStatus = v.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      const updated = await setVehicleStatus(v.id, next)
      setItems((cur) => (cur ?? []).map((x) => (x.id === v.id ? { ...x, status: updated.status } : x)))
      setMsg(next === 'ACTIVE' ? 'Listing is now visible' : 'Listing hidden')
    } catch (e) { setErr(errorMessage(e)) }
  }

  async function remove(v: OwnerVehicle) {
    if (!window.confirm(`Delete ${v.name} (${v.plate})? This cannot be undone.`)) return
    try {
      await deleteVehicle(v.id)
      setItems((cur) => (cur ?? []).filter((x) => x.id !== v.id))
      setMsg('Vehicle deleted')
    } catch (e) { setErr(errorMessage(e)) }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My vehicles</h1>
          <p className="text-sm text-slate-500">{items.length} xe • {items.filter((v) => v.status === 'ACTIVE').length} vehicles for rent</p>
        </div>
        <Link to="/my-vehicles/new"><Button>+ List a new car</Button></Link>
      </div>

      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        {(['ALL', 'ACTIVE', 'INACTIVE', 'MAINTENANCE'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`rounded-full border px-3 py-1 ${filter === s ? 'border-brand-600 bg-brand-600 text-white' : 'bg-white hover:bg-slate-50'}`}>
            {s === 'ALL' ? 'All' : statusLabel[s]}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {shown.map((v) => {
          const cover = v.images.find((i) => i.isPrimary) ?? v.images[0]
          return (
            <div key={v.id} className="flex overflow-hidden rounded-xl border bg-white shadow-sm">
              {cover
                ? <img src={cover.url} alt={v.name} className="h-auto w-40 object-cover" />
                : <div className="flex w-40 items-center justify-center bg-slate-100 text-xs text-slate-400">No photo yet</div>}
              <div className="flex flex-1 flex-col p-4">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{v.name}</h3>
                  {v.status === 'ACTIVE' && v.busyUntil
                    ? <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-700">Rented · until {new Date(v.busyUntil).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                    : <Badge status={v.status} label={v.status === 'ACTIVE' ? 'Ready to rent' : statusLabel[v.status]} />}
                </div>
                <p className="text-xs text-slate-500">{v.plate} • {v.seats} seats • {v.transmission === 'AUTO' ? 'Automatic' : 'Manual'}</p>
                <p className="mt-1 font-bold text-brand-700">{vnd(v.pricePerDay)}<span className="text-xs font-normal text-slate-500"> / day</span></p>
                <div className="mt-auto flex gap-2 pt-3">
                  <Link to={`/my-vehicles/${v.id}`}><Button variant="secondary">Manage</Button></Link>
                  {v.status !== 'MAINTENANCE' && (
                    <Button variant="ghost" onClick={() => toggle(v)}>{v.status === 'ACTIVE' ? 'Hide listing' : 'Show listing'}</Button>
                  )}
                  <Button variant="ghost" onClick={() => remove(v)} className="!text-red-600">Delete</Button>
                </div>
              </div>
            </div>
          )
        })}
        {shown.length === 0 && <p className="col-span-full rounded-xl border border-dashed bg-white p-10 text-center text-slate-500">No vehicles in this status.</p>}
      </div>
      {msg && <Toast text={msg} onDone={() => setMsg('')} />}
      {err && <Toast type="error" text={err} onDone={() => setErr('')} />}
    </div>
  )
}
