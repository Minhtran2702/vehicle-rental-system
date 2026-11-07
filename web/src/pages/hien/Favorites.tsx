import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listFavorites } from '../../api/favorites'
import { VehicleCard } from '../../api/vehicles'
import { errorMessage } from '../../api/client'
import CarCard from '../../components/CarCard'
import Spinner from '../../components/Spinner'

/** Trang "Yêu thích": các xe mình đã thả tim. Bỏ tim ở thẻ nào thì thẻ đó mất khỏi danh sách ngay. */
export default function Favorites() {
  const [items, setItems] = useState<VehicleCard[] | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => { listFavorites().then(setItems).catch((e) => setErr(errorMessage(e))) }, [])
  if (!items) return err ? <p className="text-red-600">{err}</p> : <Spinner />

  return (
    <div>
      <h1 className="mb-1 text-2xl font-extrabold text-brand-900">Favorite cars</h1>
      <p className="mb-5 text-sm text-slate-600">{items.length} xe</p>
      {items.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-slate-600">
          <p>You have not favorited any cars yet.</p>
          <Link to="/vehicles" className="mt-3 inline-block font-semibold text-brand-600 hover:underline">Find a car</Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((v) => <CarCard key={v.id} v={v} onUnfavorite={() => setItems((c) => (c ?? []).filter((x) => x.id !== v.id))} />)}
        </div>
      )}
    </div>
  )
}
