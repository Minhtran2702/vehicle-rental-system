import { Link } from 'react-router-dom'

const ITEMS = [
  { title: 'Sứ mệnh', text: 'Kết nối người cần thuê xe với chủ xe trong thành phố bằng một quy trình minh bạch: giá rõ, cọc rõ, nhận xe đúng hẹn.' },
  { title: 'Cho người thuê', text: 'Tìm xe theo loại, giá, ngày trống; xem đánh giá thật; đặt xe, thanh toán và theo dõi chuyến ngay trên web và app.' },
  { title: 'Cho chủ xe', text: 'Đăng xe, đặt giá, duyệt đơn, theo dõi lịch bảo dưỡng và doanh thu bằng một tài khoản duy nhất.' },
  { title: 'An toàn & tin cậy', text: 'Xác minh email, đánh giá sau mỗi chuyến, báo cáo xe vi phạm và đội ngũ quản trị xử lý kịp thời.' },
]
const FAQ = [
  ['Tôi cần gì để thuê xe?', 'Một tài khoản đã xác minh email, giấy phép lái xe còn hạn và tiền đặt cọc theo từng xe.'],
  ['Huỷ chuyến có mất phí không?', 'Chính sách hoàn tiền phụ thuộc thời điểm huỷ, xem chi tiết trong đơn đặt xe của bạn.'],
  ['Làm sao để cho thuê xe của tôi?', 'Đăng ký tài khoản, chọn "Trở thành chủ xe", điền thông tin và tải ảnh xe lên.'],
]

/** Trang giới thiệu (nút "Về Vehicle Rental" trên menu, giống mục "Về Mioto"). */
export default function About() {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="rounded-3xl bg-brand-900 px-6 py-12 text-center text-white sm:px-12">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Về Vehicle Rental</h1>
        <p className="mx-auto mt-3 max-w-xl text-brand-100">Nền tảng thuê xe tự lái kết nối cộng đồng chủ xe và người thuê.</p>
      </div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {ITEMS.map((i) => (
          <div key={i.title} className="rounded-2xl border bg-white p-6">
            <h2 className="text-lg font-bold text-brand-900">{i.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{i.text}</p>
          </div>
        ))}
      </div>
      <h2 className="mb-4 mt-12 text-2xl font-extrabold text-brand-900">Câu hỏi thường gặp</h2>
      <div className="space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="rounded-xl border bg-white p-4">
            <summary className="cursor-pointer font-semibold text-brand-900">{q}</summary>
            <p className="mt-2 text-sm text-slate-600">{a}</p>
          </details>
        ))}
      </div>
      <div className="mt-10 text-center">
        <Link to="/vehicles" className="inline-block rounded-lg bg-brand-600 px-7 py-3 font-bold text-white hover:bg-brand-700">Tìm xe ngay</Link>
      </div>
    </div>
  )
}
