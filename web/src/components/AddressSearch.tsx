import { useState } from 'react'
import { geocodeGoogle, hasGoogleMaps } from '../lib/googleMaps'
import { goongAutocomplete, goongPlaceLatLng, hasGoongSearch } from '../lib/goong'

type Place = { name: string; lat?: number; lng?: number; placeId?: string }

// Ô tìm địa chỉ: gõ địa chỉ rồi Enter hoặc bấm Tìm, chọn một kết quả thì gọi onPick(lat, lng).
// Dùng Nominatim (dịch vụ tìm địa điểm miễn phí của OpenStreetMap), ưu tiên kết quả ở Việt Nam.
export default function AddressSearch({ onPick }: { onPick: (lat: number, lng: number, name: string) => void }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<Place[]>([])
  const [msg, setMsg] = useState('')

  async function choose(p: Place) {
    setResults([])
    setMsg('Selected: ' + p.name)
    try {
      let { lat, lng } = p
      if ((lat === undefined || lng === undefined) && p.placeId) {
        const loc = await goongPlaceLatLng(p.placeId) // Goong chỉ trả toạ độ khi chọn một địa chỉ cụ thể
        if (!loc) { setMsg('Could not get the coordinates of this address'); return }
        lat = loc.lat; lng = loc.lng
      }
      if (lat !== undefined && lng !== undefined) onPick(Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6, p.name)
    } catch {
      setMsg('Could not get coordinates right now, please click on the map')
    }
  }

  async function search() {
    const text = q.trim()
    if (!text) return
    setBusy(true); setMsg(''); setResults([])
    try {
      let list: Place[]
      if (hasGoongSearch) {
        list = (await goongAutocomplete(text)).map((g) => ({ name: g.description, placeId: g.placeId }))
      } else if (hasGoogleMaps) {
        list = await geocodeGoogle(text)
      } else {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=vn&accept-language=vi&q=${encodeURIComponent(text)}`
        const res = await fetch(url)
        if (!res.ok) throw new Error()
        const data: { display_name: string; lat: string; lon: string }[] = await res.json()
        list = data.map((d) => ({ name: d.display_name, lat: Number(d.lat), lng: Number(d.lon) }))
      }
      if (list.length === 0) { setMsg('Address not found, try adding the district or city'); return }
      if (list.length === 1) choose(list[0]); else setResults(list)
    } catch {
      setMsg('Could not search the address right now, please click on the map')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">Find pickup address</label>
      {/* Không dùng thẻ form: trang đăng xe đã nằm trong một form, form lồng nhau sẽ làm Enter gửi cả form ngoài */}
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search() } }}
          placeholder="Example: 39/7/32 Phú Thọ, Ward 1, District 11"
          className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:border-slate-400"
        />
        <button type="button" onClick={() => void search()} disabled={busy || !q.trim()} className="shrink-0 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {busy ? 'Searching...' : 'Search'}
        </button>
      </div>
      {msg && <p className="text-xs text-slate-500">{msg}</p>}
      {results.length > 0 && (
        <ul className="max-h-48 divide-y overflow-auto rounded-lg border bg-white text-sm">
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" onClick={() => choose(r)} className="w-full px-3 py-2 text-left hover:bg-slate-50">{r.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
