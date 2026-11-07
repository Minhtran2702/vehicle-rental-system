import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Button from '../components/Button'
import NotificationBell from '../components/NotificationBell'

const link = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'border-road-500 text-brand-900' : 'border-transparent text-slate-600 hover:text-brand-700'}`

/** Khung chung cho Khách + Người dùng. Menu đổi theo vai trò. Thêm mục menu mới ở mảng bên dưới. */
export default function MainLayout() {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const menu = [
    { to: '/about', label: 'Về Vehicle Rental', show: true },
    { to: user ? '/my-vehicles/new' : '/register', label: 'Trở thành chủ xe', show: true },
    { to: '/ai', label: 'AI gợi ý', show: !!user },
    { to: '/bookings', label: 'Đơn của tôi', show: !!user },
    { to: '/my-vehicles', label: 'Xe của tôi', show: !!user },
    { to: '/reviews', label: 'Đánh giá', show: !!user },
    { to: '/favorites', label: 'Yêu thích', show: !!user },
    { to: '/admin', label: 'Quản trị', show: hasRole('ADMIN') },
  ].filter((m) => m.show)

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" onClick={(e) => { if (location.pathname === '/') { e.preventDefault(); window.location.reload() } }} className="flex items-center" aria-label="Car Rental"><img src="/logo.png" alt="Car Rental" className="h-11 w-auto" /></Link>
          <nav className="hidden gap-1 md:flex">
            {menu.map((m) => <NavLink key={m.to} to={m.to} className={link}>{m.label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-2 text-sm">
            {user ? (
              <>
                <NotificationBell />
                <Link to="/profile" className="hidden text-slate-700 hover:underline sm:block">{user.fullName}</Link>
                <Button variant="secondary" onClick={() => { logout(); navigate('/') }}>Đăng xuất</Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => navigate('/login')}>Đăng nhập</Button>
                <Button onClick={() => navigate('/register')}>Đăng ký</Button>
              </>
            )}
          </div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto border-t px-4 md:hidden">
          {menu.map((m) => <NavLink key={m.to} to={m.to} className={link}>{m.label}</NavLink>)}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-6 pt-4"><Outlet /></main>
      <footer className="mt-10 border-t bg-white text-slate-600">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1.3fr_1fr]">
          <div>
            <img src="/logo.png" alt="Car Rental" className="h-14 w-auto" />
            <p className="mt-6 font-semibold text-slate-900">vehicle-rental@gmail.com</p>
            <p className="text-sm">Gửi mail cho Vehicle Rental</p>
            <p className="mt-4 text-sm">Hỗ trợ trực tuyến 7AM – 10PM</p>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold text-slate-900">Chính sách</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to="/about" className="hover:text-brand-600">Chính sách &amp; quy định</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Quy chế hoạt động</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Chính sách bảo mật</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Giải quyết khiếu nại</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold text-slate-900">Tìm hiểu thêm</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <li><Link to="/vehicles" className="hover:text-brand-600">Tìm xe</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Về Vehicle Rental</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Hướng dẫn đặt xe</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Hỏi và trả lời</Link></li>
              <li><Link to="/about" className="hover:text-brand-600">Hướng dẫn thanh toán</Link></li>
              <li><Link to={user ? '/bookings' : '/login'} className="hover:text-brand-600">Chuyến của tôi</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold text-slate-900">Đối tác</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to={user ? '/my-vehicles/new' : '/register'} className="hover:text-brand-600">Đăng ký chủ xe</Link></li>
              <li><Link to={user ? '/my-vehicles' : '/login'} className="hover:text-brand-600">Quản lý xe của tôi</Link></li>
              <li><Link to={user ? '/profile' : '/login'} className="hover:text-brand-600">Hồ sơ cá nhân</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 text-sm sm:grid-cols-2">
            <p>© 2026 Car Rental · Đồ án cuối kỳ – Vehicle Rental System</p>
            <p>Địa chỉ: 84A Nguyên Hồng, TP. Hồ Chí Minh, Việt Nam</p>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6">
            <span className="mr-2 text-sm">Phương thức thanh toán</span>
            {[['MoMo', 'bg-pink-700 text-white'], ['VNPay', 'bg-blue-700 text-white'], ['Visa', 'bg-white text-blue-800 border'], ['Chuyển khoản', 'bg-slate-100 text-slate-700'], ['Tiền mặt', 'bg-slate-100 text-slate-700']].map(([t, c]) => (
              <span key={t} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${c}`}>{t}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
