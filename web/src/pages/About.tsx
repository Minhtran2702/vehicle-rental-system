import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listBrands, searchVehicles } from '../api/vehicles'

const img = (p: string) => { const [a, b, f] = p.split('/'); return `https://upload.wikimedia.org/wikipedia/commons/thumb/${a}/${b}/${f}/960px-${f}` }
const PIC1 = img('a/a5/2024_Mazda_CX-5_2.5_S_Select_in_Platinum_Quartz_Metallic%2C_front_right.jpg')
const PIC2 = img('6/69/2025_VinFast_VF_7_in_Vinfast_Blue%2C_front_right.jpg')

/** Trang "Về Vehicle Rental", bố cục theo trang Về Mioto: tiêu đề + giới thiệu, hai ảnh vát chéo, khẩu hiệu, con số, hai thẻ kêu gọi, liên hệ. */
export default function About() {
  const [stats, setStats] = useState({ cars: 0, brands: 0 })
  useEffect(() => {
    searchVehicles({ size: 1 }).then((d) => setStats((s) => ({ ...s, cars: d.totalItems }))).catch(() => {})
    listBrands().then((b) => setStats((s) => ({ ...s, brands: b.length }))).catch(() => {})
  }, [])

  const nums = [
    { v: `${stats.cars}+`, t: 'Xe đang cho thuê' },
    { v: `${stats.brands}+`, t: 'Hãng xe khác nhau' },
    { v: '3', t: 'Thành phố đã có mặt' },
    { v: '24/7', t: 'Đặt xe trực tuyến' },
  ]

  return (
    <div className="-mx-4 -mt-4 sm:mx-0 sm:mt-0">
      <section className="mx-auto max-w-4xl px-5 pb-10 pt-12 sm:pt-16">
        <h1 className="text-4xl font-extrabold leading-tight text-brand-900 sm:text-6xl">Vehicle Rental – Cùng bạn đến mọi hành trình</h1>
        <p className="mt-8 text-lg leading-relaxed text-slate-600">
          Mỗi chuyến đi là một hành trình khám phá cuộc sống và thế giới xung quanh. Vì vậy chất lượng trải nghiệm của khách hàng luôn là ưu tiên hàng đầu của chúng tôi.
        </p>
        <p className="mt-5 text-lg leading-relaxed text-slate-600">
          Vehicle Rental là nền tảng chia sẻ ô tô, kết nối chủ xe và người thuê một cách nhanh chóng, an toàn và tiện lợi, với giá và tiền cọc rõ ràng ngay từ đầu.
        </p>
      </section>

      <section className="mx-auto grid max-w-5xl grid-cols-2 gap-3 px-5">
        <img src={PIC1} alt="" className="h-48 w-full object-cover sm:h-80" style={{ clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)', borderRadius: '1.5rem 0 0 1.5rem' }} />
        <img src={PIC2} alt="" className="h-48 w-full object-cover sm:h-80" style={{ clipPath: 'polygon(8% 0, 100% 0, 100% 100%, 0 100%)', borderRadius: '0 1.5rem 1.5rem 0' }} />
      </section>

      <section className="mx-auto max-w-4xl px-5 py-14">
        <h2 className="text-3xl font-extrabold text-brand-600 sm:text-4xl">Drive. Explore. Inspire.</h2>
        <p className="mt-2 text-xl font-semibold text-brand-900">Cầm lái và khám phá thế giới đầy cảm hứng.</p>
        <p className="mt-6 leading-relaxed text-slate-600">
          Chúng tôi hướng tới một cộng đồng người dùng ô tô văn minh và uy tín, mang lại giá trị thiết thực cho mọi thành viên: người thuê có xe đẹp, giá rõ; chủ xe có thêm thu nhập từ chiếc xe nhàn rỗi.
        </p>
        <p className="mt-4 leading-relaxed text-slate-600">
          Tài khoản được xác minh qua email, mỗi chuyến đều có đánh giá sau khi kết thúc, và người dùng có thể báo cáo xe vi phạm để đội ngũ quản trị xử lý kịp thời.
        </p>
      </section>

      <section className="bg-brand-50 py-14 sm:rounded-3xl">
        <h2 className="mb-10 text-center text-3xl font-extrabold text-brand-900">Vehicle Rental và những con số</h2>
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-8 px-5 text-center sm:grid-cols-4">
          {nums.map((n) => (
            <div key={n.t}>
              <p className="text-4xl font-extrabold text-brand-600">{n.v}</p>
              <p className="mt-1 text-sm text-slate-600">{n.t}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-14 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">Bắt đầu ngay hôm nay</p>
        <h2 className="mt-2 text-3xl font-extrabold text-brand-900">Xe đã sẵn sàng. Bắt đầu hành trình ngay!</h2>
        <div className="mt-8 grid gap-5 text-left sm:grid-cols-2">
          <div className="rounded-3xl border bg-white p-7">
            <h3 className="text-xl font-bold text-brand-900">Thuê xe tự lái</h3>
            <p className="mt-2 text-slate-600">Tự tay cầm lái chiếc xe bạn yêu thích cho hành trình thêm hứng khởi.</p>
            <Link to="/vehicles" className="mt-5 inline-block rounded-lg bg-brand-600 px-6 py-2.5 font-bold text-white hover:bg-brand-700">Tìm xe</Link>
          </div>
          <div className="rounded-3xl border bg-white p-7">
            <h3 className="text-xl font-bold text-brand-900">Cho thuê xe của bạn</h3>
            <p className="mt-2 text-slate-600">Đăng xe, tự đặt giá thuê và nhận khách khi bạn sẵn sàng.</p>
            <Link to="/my-vehicles/new" className="mt-5 inline-block rounded-lg border border-brand-600 px-6 py-2.5 font-bold text-brand-600 hover:bg-brand-50">Trở thành chủ xe</Link>
          </div>
        </div>
        <p className="mt-10 text-sm text-slate-500">Liên hệ hỗ trợ: 84A Nguyên Hồng, TP. Hồ Chí Minh</p>
      </section>
    </div>
  )
}
