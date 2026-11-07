import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CarCard from '../components/CarCard'
import { VehicleCard, searchVehicles } from '../api/vehicles'
import { useAuth } from '../auth/AuthContext'

const TYPES = ['Sedan', 'SUV', 'MPV', 'Hatchback', 'Pickup', 'Luxury', 'Electric']
const today = () => new Date().toISOString().slice(0, 10)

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
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [featured, setFeatured] = useState<VehicleCard[]>([])

  useEffect(() => { searchVehicles({ sort: 'rating', size: 9 }).then((d) => setFeatured(d.items)).catch(() => {}) }, [])

  function search(e: FormEvent) {
    e.preventDefault()
    const p = new URLSearchParams()
    if (q.trim()) p.set('q', q.trim())
    if (from && to) { p.set('from', from); p.set('to', to) }
    navigate(`/vehicles${p.toString() ? `?${p}` : ''}`)
  }

  const bg = featured.find((v) => v.imageUrl)?.imageUrl

  return (
    <div className="-mx-4 -mt-4 sm:mx-0 sm:mt-0">
      <section className="relative overflow-hidden bg-brand-900 sm:rounded-3xl">
        {bg && <img src={bg} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />}
        <div className="absolute inset-0 bg-gradient-to-t from-brand-900 via-brand-900/50 to-brand-900/20" aria-hidden="true" />
        <div className="relative px-5 pb-10 pt-14 text-center text-white sm:px-12 sm:pb-14 sm:pt-20">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Vehicle Rental – Cùng bạn trên mọi hành trình</h1>
          <p className="mx-auto mt-3 max-w-xl text-brand-100 sm:text-lg">Thuê xe tự lái từ chủ xe trong thành phố, giá rõ ràng, nhận xe đúng hẹn.</p>

          <form onSubmit={search} className="mx-auto mt-8 max-w-4xl rounded-2xl bg-white p-4 text-left text-slate-800 shadow-2xl sm:p-5">
            <div className="mb-3 inline-block border-b-2 border-brand-600 pb-1 text-sm font-bold text-brand-600">Xe tự lái</div>
            <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
              <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-slate-500">Bạn muốn thuê xe gì?</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hãng, mẫu xe, loại xe…" className="w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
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

        <section className="mt-10">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-2xl font-extrabold text-brand-900">Xe dành cho bạn</h2>
            <Link to="/vehicles" className="text-sm font-semibold text-brand-600 hover:underline">Xem tất cả</Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((v) => <CarCard key={v.id} v={v} />)}</div>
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
