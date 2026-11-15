import { useEffect, useRef, useState } from 'react'
import { hasGoogleMaps } from '../lib/googleMaps'
import GoogleMapPicker from './GoogleMapPicker'
import GoongMapPicker from './GoongMapPicker'
import { hasGoongMap } from '../lib/goong'

// Bản đồ chọn vị trí: bấm lên bản đồ hoặc kéo ghim để đổi toạ độ.
// Leaflet nạp từ CDN lúc cần dùng, nên không phải cài thêm thư viện.
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'

/* eslint-disable @typescript-eslint/no-explicit-any */
let loading: Promise<any> | null = null
function loadLeaflet(): Promise<any> {
  const w = window as any
  if (w.L) return Promise.resolve(w.L)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = LEAFLET_CSS
    document.head.appendChild(css)
    const js = document.createElement('script')
    js.src = LEAFLET_JS
    js.onload = () => resolve(w.L)
    js.onerror = () => { loading = null; reject(new Error('Could not load the map')) }
    document.body.appendChild(js)
  })
  return loading
}

function LeafletMapPicker({ lat, lng, onChange }: { lat: number; lng: number; onChange: (lat: number, lng: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const marker = useRef<any>(null)
  const cb = useRef(onChange)
  cb.current = onChange
  const [err, setErr] = useState('')
  const [gpsMsg, setGpsMsg] = useState('')

  useEffect(() => {
    let dead = false
    loadLeaflet().then((L) => {
      if (dead || !box.current || map.current) return
      const m = L.map(box.current, { attributionControl: false }).setView([lat, lng], 15)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
      L.control.attribution({ prefix: false }).addTo(m)
      const mk = L.marker([lat, lng], { draggable: true }).addTo(m)
      const round = (n: number) => Math.round(n * 1e6) / 1e6
      mk.on('dragend', () => { const p = mk.getLatLng(); cb.current(round(p.lat), round(p.lng)) })
      m.on('click', (e: any) => { mk.setLatLng(e.latlng); cb.current(round(e.latlng.lat), round(e.latlng.lng)) })
      map.current = m
      marker.current = mk
    }).catch((e) => setErr(e.message))
    return () => { dead = true; if (map.current) { map.current.remove(); map.current = null } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // toạ độ đổi từ ô nhập thì ghim chạy theo
  useEffect(() => {
    if (!map.current || !marker.current || !Number.isFinite(lat) || !Number.isFinite(lng)) return
    const cur = marker.current.getLatLng()
    if (Math.abs(cur.lat - lat) > 1e-7 || Math.abs(cur.lng - lng) > 1e-7) {
      marker.current.setLatLng([lat, lng])
      map.current.setView([lat, lng], Math.max(map.current.getZoom(), 16))
    }
  }, [lat, lng])

  function useMyLocation() {
    if (!navigator.geolocation) { setGpsMsg('Your browser does not support geolocation'); return }
    setGpsMsg('Getting location...')
    navigator.geolocation.getCurrentPosition(
      (p) => { setGpsMsg(''); onChange(Math.round(p.coords.latitude * 1e6) / 1e6, Math.round(p.coords.longitude * 1e6) / 1e6) },
      () => setGpsMsg('Could not get your location, please allow location access'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="space-y-2">
      {err ? <p className="text-sm text-red-600">{err}</p> : <div ref={box} className="h-72 w-full overflow-hidden rounded-xl border" />}
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <button type="button" onClick={useMyLocation} className="rounded-lg border px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">My location</button>
        <span>{gpsMsg || 'Tap the map or drag the pin to choose the pickup spot.'}</span>
      </div>
    </div>
  )
}

// Ưu tiên Goong (có VITE_GOONG_MAPTILES_KEY), rồi Google (VITE_GOOGLE_MAPS_KEY), chưa có key nào thì dùng OpenStreetMap
export default function MapPicker(props: { lat: number; lng: number; onChange: (lat: number, lng: number) => void }) {
  if (hasGoongMap) return <GoongMapPicker {...props} />
  return hasGoogleMaps ? <GoogleMapPicker {...props} /> : <LeafletMapPicker {...props} />
}
