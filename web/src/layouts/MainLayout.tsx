import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Button from '../components/Button'
import NotificationBell from '../components/NotificationBell'
import UserMenu from '../components/UserMenu'

const link = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'border-road-500 text-brand-900' : 'border-transparent text-slate-600 hover:text-brand-700'}`

/** Khung chung cho Khách + Người dùng. Menu đổi theo vai trò. Thêm mục menu mới ở mảng bên dưới. */
export default function MainLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const menu = [
    { to: '/about', label: 'About Vehicle Rental', show: true },
    { to: user ? '/my-vehicles/new' : '/register', label: 'Become an owner', show: true },
  ].filter((m) => m.show)

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 print:hidden border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link to="/" onClick={(e) => { if (location.pathname === '/') { e.preventDefault(); window.location.reload() } }} className="flex items-center" aria-label="Car Rental"><img src="/logo.png" alt="Car Rental" className="h-11 w-auto" /></Link>
          <nav className="hidden gap-1 md:flex">
            {menu.map((m) => <NavLink key={m.to} to={m.to} className={link}>{m.label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-2 text-sm">
            {user ? (
              <>
                <NotificationBell />
                <UserMenu />
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => navigate('/login')}>Sign in</Button>
                <Button onClick={() => navigate('/register')}>Sign up</Button>
              </>
            )}
          </div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto border-t px-4 md:hidden">
          {menu.map((m) => <NavLink key={m.to} to={m.to} className={link}>{m.label}</NavLink>)}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-10 pt-6"><Outlet /></main>
      <footer className="mt-10 print:hidden border-t bg-white text-slate-600">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1.3fr_1fr]">
          <div>
            <img src="/logo.png" alt="Car Rental" className="h-14 w-auto" />
            <p className="mt-6 font-semibold text-slate-900">vehicle-rental@gmail.com</p>
            <p className="text-sm">Email Vehicle Rental</p>
            <p className="mt-4 text-sm">Online support 7AM – 10PM</p>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold text-slate-900">Policies</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to="/about" className="hover:text-brand-600">Policies &amp; terms</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Operating regulations</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Privacy policy</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Complaint resolution</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold text-slate-900">Learn more</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <li><Link to="/vehicles" className="hover:text-brand-600">Find a car</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">About Vehicle Rental</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">How to book</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">FAQ</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Payment guide</Link></li>
              <li><Link to={user ? '/bookings' : '/login'} className="hover:text-brand-600">My trips</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold text-slate-900">Partners</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to={user ? '/my-vehicles/new' : '/register'} className="hover:text-brand-600">Become an owner</Link></li>
              <li><Link to={user ? '/my-vehicles' : '/login'} className="hover:text-brand-600">Manage my vehicles</Link></li>
              <li><Link to={user ? '/profile' : '/login'} className="hover:text-brand-600">Personal profile</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 text-sm sm:grid-cols-2">
            <p>© 2026 Car Rental · Final project – Vehicle Rental System</p>
            <p>Address: 84A Nguyên Hồng, Ho Chi Minh City, Vietnam</p>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-6">
            <span className="mr-2 text-sm">Payment method</span>
            {[['MoMo', 'bg-pink-700 text-white'], ['VNPay', 'bg-blue-700 text-white'], ['Visa', 'bg-white text-blue-800 border'], ['Bank transfer', 'bg-slate-100 text-slate-700'], ['Cash', 'bg-slate-100 text-slate-700']].map(([t, c]) => (
              <span key={t} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${c}`}>{t}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
