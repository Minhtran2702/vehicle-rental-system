export const LOCATIONS: { city: string; districts: string[] }[] = [
  { city: 'Hồ Chí Minh', districts: ['District 1', 'Quận 3', 'Quận 7', 'Quận Bình Thạnh', 'TP. Thủ Đức', 'Quận Tân Bình'] },
  { city: 'Hà Nội', districts: ['Quận Ba Đình', 'Quận Cầu Giấy', 'Quận Hoàn Kiếm', 'Quận Đống Đa', 'Quận Nam Từ Liêm'] },
  { city: 'Đà Nẵng', districts: ['Quận Hải Châu', 'Quận Sơn Trà', 'Quận Thanh Khê', 'Quận Ngũ Hành Sơn'] },
]

/** Chọn địa điểm thuê xe: cả thành phố hoặc từng quận. Dùng danh sách thả xuống để luôn thấy đủ các lựa chọn. */
export default function LocationSelect({ value, onChange, className = '' }: { value: string; onChange: (v: string) => void; className?: string }) {
  const known = value === '' || LOCATIONS.some((l) => l.city === value || l.districts.includes(value))
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value="">All locations</option>
      {!known && <option value={value}>{value}</option>}
      {LOCATIONS.map((l) => (
        <optgroup key={l.city} label={l.city}>
          <option value={l.city}>All {l.city}</option>
          {l.districts.map((d) => <option key={d} value={d}>{d}</option>)}
        </optgroup>
      ))}
    </select>
  )
}
