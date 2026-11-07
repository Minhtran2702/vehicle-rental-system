import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { searchVehicles } from '../api/vehicles'
import { useAuth } from '../auth/AuthContext'

const TYPES = ['Sedan', 'SUV', 'MPV', 'Hatchback', 'Pickup', 'Luxury', 'Electric']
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
  { key: 'Hồ Chí Minh', name: 'TP. Hồ Chí Minh', img: hero('7/7a/Saigon_at_Blue_Hour.jpg') },
  { key: 'Hà Nội', name: 'Hà Nội', img: hero('1/19/Hoan_kiem_lake_turtle_tower_hanoi_2007_01.jpg') },
  { key: 'Đà Nẵng', name: 'Đà Nẵng', img: hero('d/d1/Da_nang_dragon_bridge.jpg') },
]
const STEPS = [
  { n: '1', title: 'Chọn xe', text: 'Tìm theo loại xe, giá, ngày thuê và xem đánh giá thật từ khách trước.' },
  { n: '2', title: 'Đặt xe', text: 'Chọn ngày giờ nhận – trả, áp mã giảm giá và gửi yêu cầu cho chủ xe.' },
  { n: '3', title: 'Nhận xe', text: 'Chủ xe xác nhận, bạn thanh toán và nhận xe đúng giờ đã hẹn.' },
  { n: '4', title: 'Trả xe & đánh giá', text: 'Kết thúc chuyến đi, để lại đánh giá giúp cộng đồng chọn xe tốt hơn.' },
]
const REASONS = [
  { title: 'Giá và tiền cọc rõ ràng', text: 'Giá thuê theo ngày và tiền đặt cọc hiện ngay trên từng xe, không phí ẩn.' },
  { title: 'Xe đa dạng', text: 'Từ xe nhỏ đô thị, SUV, MPV 7 chỗ đến xe điện và xe sang.' },
  { title: 'Chủ xe xác thực', text: 'Tài khoản xác minh qua email, xe được kiểm duyệt và có thể báo cáo khi sai thông tin.' },
  { title: 'Một tài khoản, hai vai trò', text: 'Hôm nay thuê xe đi chơi, mai đăng xe của mình lên cho thuê.' },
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
        <div className="relative px-5 pb-10 pt-14 text-center text-white sm:px-12 sm:pb-14 sm:pt-20">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Vehicle Rental – Cùng bạn trên mọi hành trình</h1>
          <p className="mx-auto mt-3 max-w-xl text-brand-100 sm:text-lg">Thuê xe tự lái từ chủ xe trong thành phố, giá rõ ràng, nhận xe đúng hẹn.</p>

          <form onSubmit={search} className="mx-auto mt-8 max-w-4xl rounded-2xl bg-white p-4 text-left text-slate-800 shadow-2xl sm:p-5">
            <div className="mb-3 inline-block border-b-2 border-brand-600 pb-1 text-sm font-bold text-brand-600">Xe tự lái</div>
            <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Địa điểm thuê xe</span>
                <input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Quận, thành phố…" list="home-loc" className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
                <datalist id="home-loc"><option value="Hồ Chí Minh" /><option value="Hà Nội" /><option value="Đà Nẵng" /></datalist></label>
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Ngày nhận</span>
                <input type="date" min={today()} value={from} onChange={(e) => setFrom(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Ngày trả</span>
                <input type="date" min={from || today()} value={to} onChange={(e) => setTo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <button type="submit" className="rounded-lg bg-brand-600 px-8 py-3 font-bold text-white shadow-md transition hover:bg-brand-700">Tìm xe</button>
            </div>
          </form>
        </div>
      </section>

      <div className="px-4 sm:px-0">
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-extrabold text-brand-900">Loại xe</h2>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <Link key={t} to={`/vehicles?category=${encodeURIComponent(t)}`}
                className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 transition hover:border-brand-600 hover:bg-brand-600 hover:text-white">{t}</Link>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="mb-6 text-center text-3xl font-extrabold text-brand-900">Địa điểm nổi bật</h2>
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
          <h2 className="mb-6 text-center text-2xl font-extrabold text-brand-900">Hướng dẫn thuê xe</h2>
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
          <h2 className="mb-6 text-center text-2xl font-extrabold text-brand-900">Ưu điểm của Vehicle Rental</h2>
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
            <h2 className="text-3xl font-extrabold leading-tight">Bạn có xe nhàn rỗi?<br />Cho thuê để có thêm thu nhập.</h2>
            <p className="mt-3 text-brand-100">Tự đặt giá thuê, tiền cọc và chọn lúc nào xe nhận khách.</p>
            <Link to={user ? '/my-vehicles/new' : '/register'} className="mt-6 inline-block rounded-lg bg-road-500 px-7 py-3 font-bold text-brand-900 shadow-md transition hover:bg-road-400">
              {user ? 'Đăng xe của bạn' : 'Đăng ký làm chủ xe'}
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
