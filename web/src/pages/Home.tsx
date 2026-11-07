import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LocationSelect from '../components/LocationSelect'
import { searchVehicles } from '../api/vehicles'
import { useAuth } from '../auth/AuthContext'

const W = 'https://upload.wikimedia.org/wikipedia/commons/thumb/'
const hero = (p: string) => { const f = p.split('/')[2]; return `${W}${p.split('/').slice(0, 2).join('/')}/${f}/960px-${f}` }
// Ảnh banner đổi ngẫu nhiên mỗi lần tải trang
const HEROES = [
  'c/c3/2020_Mazda3_Premium_Package_in_Deep_Crystal_Blue_Mica%2C_front_left.jpg',
  'a/a1/2023_Honda_CR-V_EX_AWD_in_Lunar_Silver_Metallic%2C_front_left.jpg',
  '3/39/2019_Hyundai_Santa_Fe_HTRAC_Front.jpg',
  'f/f7/2020_Mercedes-Benz_GLC_300_4MATIC_in_Polar_White%2C_front_left.jpg',
  '1/19/2024_Ford_Everest_2.0_Trend_Turbo_in_Aluminum_Metallic%2C_front_right.jpg',
  '3/3d/2020_BMW_M340i_xDrive_in_Black_Sapphire_Metallic%2C_front_left.jpg',
].map(hero)
const today = () => new Date().toISOString().slice(0, 10)

const PLACES = [
  { key: 'Hồ Chí Minh', name: 'Ho Chi Minh City', img: hero('7/7a/Saigon_at_Blue_Hour.jpg') },
  { key: 'Hà Nội', name: 'Hà Nội', img: hero('1/19/Hoan_kiem_lake_turtle_tower_hanoi_2007_01.jpg') },
  { key: 'Đà Nẵng', name: 'Đà Nẵng', img: hero('d/d1/Da_nang_dragon_bridge.jpg') },
]
const STEPS = [
  { n: '1', title: 'Choose a car', text: 'Search by category, price and rental dates, and read real reviews from customers first.' },
  { n: '2', title: 'Book now', text: 'Choose pickup and return times, apply a coupon and send a request to the owner.' },
  { n: '3', title: 'Pickup', text: 'The owner confirms, you pay and pick up the car on time as agreed.' },
  { n: '4', title: 'Return & review', text: 'Finish the trip and leave a review to help the community choose better cars.' },
]
const REASONS = [
  { title: 'Clear price and deposit', text: 'Daily price and deposit are shown right on each car, no hidden fees.' },
  { title: 'Wide variety of cars', text: 'From small city cars, SUVs and 7-seat MPVs to electric and luxury cars.' },
  { title: 'Verified owners', text: 'Accounts are verified by email, listings are moderated and can be reported when the information is wrong.' },
  { title: 'One account, two roles', text: 'Rent a car for a trip today, list your own car for rent tomorrow.' },
]

/** Trang chủ kiểu Mioto: banner lớn có ô tìm xe, loại xe, xe nổi bật, hướng dẫn thuê xe, ưu điểm, mời làm chủ xe. */
export default function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loc, setLoc] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [counts, setCounts] = useState<Record<string, number>>({})

  useEffect(() => {
    PLACES.forEach((pl) => searchVehicles({ location: pl.key, size: 1 }).then((d) => setCounts((c) => ({ ...c, [pl.key]: d.totalItems }))).catch(() => {}))
  }, [])

  function search(e: FormEvent) {
    e.preventDefault()
    const p = new URLSearchParams()
    if (loc.trim()) p.set('location', loc.trim())
    if (from && to) { p.set('from', from); p.set('to', to) }
    navigate(`/vehicles${p.toString() ? `?${p}` : ''}`)
  }

  const [bg] = useState(() => HEROES[Math.floor(Math.random() * HEROES.length)])

  return (
    <div className="-mx-4 -mt-4 sm:mx-0 sm:mt-0">
      <section className="relative overflow-hidden bg-brand-900 sm:rounded-3xl">
        {bg && <img src={bg} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />}
        <div className="absolute inset-0 bg-gradient-to-t from-brand-900 via-brand-900/50 to-brand-900/20" aria-hidden="true" />
        <div className="relative px-5 pb-12 pt-16 text-center text-white sm:px-12 sm:pb-20 sm:pt-28">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">Vehicle Rental – With you on every journey</h1>
          <p className="mx-auto mt-3 max-w-xl text-brand-100 sm:text-xl">Rent self-drive cars from owners in your city, with clear prices and on-time pickup.</p>

          <form onSubmit={search} className="mx-auto mt-10 max-w-5xl rounded-3xl bg-white p-5 text-left text-slate-800 shadow-2xl sm:p-7">
            <div className="mb-3 inline-block border-b-2 border-brand-600 pb-1 text-sm font-bold text-brand-600">Self-drive</div>
            <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Pickup location</span>
                <LocationSelect value={loc} onChange={setLoc} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Pickup date</span>
                <input type="date" min={today()} value={from} onChange={(e) => setFrom(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Return date</span>
                <input type="date" min={from || today()} value={to} onChange={(e) => setTo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <button type="submit" className="rounded-lg bg-brand-600 px-8 py-3 font-bold text-white shadow-md transition hover:bg-brand-700">Find a car</button>
            </div>
          </form>
        </div>
      </section>

      <div className="px-4 sm:px-0">
        <section className="mt-12">
          <h2 className="mb-6 text-center text-3xl font-extrabold text-brand-900">Popular locations</h2>
          <div className="grid gap-5 sm:grid-cols-3">
            {PLACES.map((pl) => (
              <Link key={pl.key} to={`/vehicles?location=${encodeURIComponent(pl.key)}`}
                className="group relative block aspect-[3/4] overflow-hidden rounded-3xl bg-brand-100 shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                <img src={pl.img} alt={pl.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" aria-hidden="true" />
                <div className="absolute bottom-5 left-5 text-white">
                  <p className="text-xl font-bold">{pl.name}</p>
                  <p className="text-sm opacity-90">{counts[pl.key] !== undefined ? `${counts[pl.key]} xe` : ' '}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="mb-6 text-center text-2xl font-extrabold text-brand-900">How to rent a car</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-2xl border bg-white p-5 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-lg font-extrabold text-white">{s.n}</div>
                <h3 className="mt-3 font-bold text-brand-900">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="mb-6 text-center text-2xl font-extrabold text-brand-900">Why Vehicle Rental</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {REASONS.map((r) => (
              <div key={r.title} className="rounded-2xl bg-brand-50 p-5">
                <h3 className="font-bold text-brand-900">{r.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{r.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14 overflow-hidden rounded-3xl bg-brand-900 p-8 text-white sm:p-12">
          <div className="max-w-xl">
            <h2 className="text-3xl font-extrabold leading-tight">Have an idle car?<br />Rent it out to earn extra income.</h2>
            <p className="mt-3 text-brand-100">Set your own rental price and deposit, and choose when your car accepts guests.</p>
            <Link to={user ? '/my-vehicles/new' : '/register'} className="mt-6 inline-block rounded-lg bg-road-500 px-7 py-3 font-bold text-brand-900 shadow-md transition hover:bg-road-400">
              {user ? 'List your car' : 'Register as an owner'}
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
