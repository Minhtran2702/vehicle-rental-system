import { Navigate, createBrowserRouter } from 'react-router-dom'
import RequireAuth from '../auth/RequireAuth'
import AdminLayout from '../layouts/AdminLayout'
import MainLayout from '../layouts/MainLayout'
import BookingDetail from '../pages/dat/BookingDetail'
import VehicleDetail from '../pages/hien/VehicleDetail'
import Vehicles from '../pages/hien/Vehicles'
import Favorites from '../pages/hien/Favorites'
import AdminDashboard from '../pages/hien/AdminDashboard'
import AdminUsers from '../pages/hien/AdminUsers'
import AdminUserDetail from '../pages/hien/AdminUserDetail'
import AdminVehicles from '../pages/hien/AdminVehicles'
import AdminReviews from '../pages/hien/AdminReviews'
import AdminReports from '../pages/hien/AdminReports'
import AdminNotifications from '../pages/hien/AdminNotifications'
import BookingReceipt from '../pages/dat/BookingReceipt'
import BookingNew from '../pages/dat/BookingNew'
import AdminBookings from '../pages/dat/AdminBookings'
import AdminCoupons from '../pages/dat/AdminCoupons'
import Bookings from '../pages/dat/Bookings'
import Notifications from '../pages/dat/Notifications'
import About from '../pages/About'
import Home from '../pages/Home'
import Login from '../pages/Login'
import { Forbidden, NotFound } from '../pages/NotFound'
import MyVehicles from '../pages/minh/MyVehicles'
import Profile from '../pages/minh/Profile'
import Register from '../pages/minh/Register'
import ForgotPassword from '../pages/minh/ForgotPassword'
import Reviews from '../pages/minh/Reviews'
import VehicleForm from '../pages/minh/VehicleForm'
import VehicleManage from '../pages/minh/VehicleManage'

/**
 * Khách (public) → Người dùng (cần đăng nhập, bọc RequireAuth) → Admin (cần vai trò ADMIN).
 * Thêm trang mới: import trang rồi thêm 1 dòng vào đúng nhóm bên dưới.
 */
export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <About /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      // --- Trang của Khách: thêm ở đây ---
      { path: 'vehicles', element: <Vehicles /> },
      { path: 'vehicles/:id', element: <VehicleDetail /> },

      { element: <RequireAuth />, children: [
        { path: 'profile', element: <Profile /> },
        { path: 'my-vehicles', element: <MyVehicles /> },
        { path: 'my-vehicles/new', element: <VehicleForm /> },
        { path: 'my-vehicles/:id', element: <VehicleManage /> },
        { path: 'reviews', element: <Reviews /> },
        { path: 'favorites', element: <Favorites /> },
        { path: 'bookings', element: <Bookings /> },
        { path: 'owner/bookings', element: <Navigate to="/bookings?tab=owner" replace /> },
        { path: 'notifications', element: <Notifications /> },
        { path: 'bookings/:id', element: <BookingDetail /> },
        { path: 'bookings/:id/receipt', element: <BookingReceipt /> },
        { path: 'book/:vehicleId', element: <BookingNew /> },
        // --- Trang của Người dùng (cần đăng nhập): thêm ở đây ---
      ] },
      { path: 'forbidden', element: <Forbidden /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: <RequireAuth roles={['ADMIN']} />,
    children: [{ element: <AdminLayout />, children: [
      { index: true, element: <AdminDashboard /> },
      { path: 'users', element: <AdminUsers /> },
      { path: 'users/:id', element: <AdminUserDetail /> },
      { path: 'bookings', element: <AdminBookings /> },
      { path: 'coupons', element: <AdminCoupons /> },
      { path: 'vehicles', element: <AdminVehicles /> },
      { path: 'reviews', element: <AdminReviews /> },
      { path: 'reports', element: <AdminReports /> },
      { path: 'notifications', element: <AdminNotifications /> },
      // --- Trang của Admin: thêm ở đây (đường dẫn con, ví dụ { path: 'users', element: <Users /> }) ---
    ] }],
  },
])
