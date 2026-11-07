/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react'
import { loadGoogleMaps } from '../lib/googleMaps'

// Bản đồ Google: bấm lên bản đồ hoặc kéo ghim để đổi toạ độ.
export default function GoogleMapPicker({ lat, lng, onChange }: { lat: number; lng: number; onChange: (lat: number, lng: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const marker = useRef<any>(null)
  const cb = useRef(onChange)
  cb.current = onChange
  const [err, setErr] = useState('')
  const [gpsMsg, setGpsMsg] = useState('')

  useEffect(() => {
    let dead = false
    const round = (n: number) => Math.round(n * 1e6) / 1e6
    loadGoogleMaps().then((maps) => {
      if (dead || !box.current || map.current) return
      const m = new maps.Map(box.current, { center: { lat, lng }, zoom: 16, streetViewControl: false, mapTypeControl: false, fullscreenControl: false })
      const mk = new maps.Marker({ position: { lat, lng }, map: m, draggable: true })
      mk.addListener('dragend', () => { const p = mk.getPosition(); cb.current(round(p.lat()), round(p.lng())) })
      m.addListener('click', (e: any) => { mk.setPosition(e.latLng); cb.current(round(e.latLng.lat()), round(e.latLng.lng())) })
      map.current = m
      marker.current = mk
    }).catch((e) => setErr(e.message))
    return () => { dead = true; map.current = null; marker.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // toạ độ đổi từ ô nhập hoặc ô tìm địa chỉ thì ghim và bản đồ chạy theo
  useEffect(() => {
    if (!map.current || !marker.current || !Number.isFinite(lat) || !Number.isFinite(lng)) return
    const cur = marker.current.getPosition()
    if (Math.abs(cur.lat() - lat) > 1e-7 || Math.abs(cur.lng() - lng) > 1e-7) {
      marker.current.setPosition({ lat, lng })
      map.current.panTo({ lat, lng })
      if (map.current.getZoom() < 16) map.current.setZoom(17)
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
