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
    { v: `${stats.cars}+`, t: 'Vehicles for rent' },
    { v: `${stats.brands}+`, t: 'Different brands' },
    { v: '3', t: 'Cities covered' },
    { v: '24/7', t: 'Online booking' },
  ]

  return (
    <div className="-mx-4 -mt-4 sm:mx-0 sm:mt-0">
      <section className="mx-auto max-w-4xl px-5 pb-10 pt-12 sm:pt-16">
        <h1 className="text-4xl font-extrabold leading-tight text-brand-900 sm:text-6xl">Vehicle Rental – With you on every journey</h1>
        <p className="mt-8 text-lg leading-relaxed text-slate-600">
          Every trip is a journey to discover life and the world around us. That is why the quality of our customers' experience is always our top priority.
        </p>
        <p className="mt-5 text-lg leading-relaxed text-slate-600">
          Vehicle Rental is a car-sharing platform that connects owners and renters quickly, safely and conveniently, with clear prices and deposits from the start.
        </p>
      </section>

      <section className="mx-auto grid max-w-5xl grid-cols-2 gap-3 px-5">
        <img src={PIC1} alt="" className="h-48 w-full object-cover sm:h-80" style={{ clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)', borderRadius: '1.5rem 0 0 1.5rem' }} />
        <img src={PIC2} alt="" className="h-48 w-full object-cover sm:h-80" style={{ clipPath: 'polygon(8% 0, 100% 0, 100% 100%, 0 100%)', borderRadius: '0 1.5rem 1.5rem 0' }} />
      </section>

      <section className="mx-auto max-w-4xl px-5 py-14">
        <h2 className="text-3xl font-extrabold text-brand-600 sm:text-4xl">Drive. Explore. Inspire.</h2>
        <p className="mt-2 text-xl font-semibold text-brand-900">Take the wheel and explore an inspiring world.</p>
        <p className="mt-6 leading-relaxed text-slate-600">
          We aim for a civilized and trustworthy community of car users that brings real value to every member: renters get great cars at clear prices; owners earn extra income from an idle car.
        </p>
        <p className="mt-4 leading-relaxed text-slate-600">
          Accounts are verified by email, every trip is reviewed after it ends, and users can report violating vehicles so the admin team can act promptly.
        </p>
      </section>

      <section className="bg-brand-50 py-14 sm:rounded-3xl">
        <h2 className="mb-10 text-center text-3xl font-extrabold text-brand-900">Vehicle Rental in numbers</h2>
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
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">Get started today</p>
        <h2 className="mt-2 text-3xl font-extrabold text-brand-900">Your car is ready. Start your journey now!</h2>
        <div className="mt-8 grid gap-5 text-left sm:grid-cols-2">
          <div className="rounded-3xl border bg-white p-7">
            <h3 className="text-xl font-bold text-brand-900">Rent a self-drive car</h3>
            <p className="mt-2 text-slate-600">Take the wheel of the car you love for a more exciting journey.</p>
            <Link to="/vehicles" className="mt-5 inline-block rounded-lg bg-brand-600 px-6 py-2.5 font-bold text-white hover:bg-brand-700">Find a car</Link>
          </div>
          <div className="rounded-3xl border bg-white p-7">
            <h3 className="text-xl font-bold text-brand-900">Rent out your car</h3>
            <p className="mt-2 text-slate-600">List your car, set your own price and welcome guests when you are ready.</p>
            <Link to="/my-vehicles/new" className="mt-5 inline-block rounded-lg border border-brand-600 px-6 py-2.5 font-bold text-brand-600 hover:bg-brand-50">Become an owner</Link>
          </div>
        </div>
        <p className="mt-10 text-sm text-slate-500">Contact support: 84A Nguyên Hồng, Ho Chi Minh City</p>
      </section>
    </div>
  )
}
