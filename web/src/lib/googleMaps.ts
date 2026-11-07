/* eslint-disable @typescript-eslint/no-explicit-any */
// Nạp Google Maps JavaScript API một lần duy nhất. Key đặt trong web/.env.development.local:
//   VITE_GOOGLE_MAPS_KEY=...   (bật "Maps JavaScript API" và "Geocoding API" cho key này)
export const GOOGLE_MAPS_KEY: string = (import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined) ?? ''
export const hasGoogleMaps = GOOGLE_MAPS_KEY.length > 0

let loading: Promise<any> | null = null
export function loadGoogleMaps(): Promise<any> {
  const w = window as any
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const cb = '__initGoogleMaps'
    w[cb] = () => resolve(w.google.maps)
    const js = document.createElement('script')
    js.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&language=vi&region=VN&callback=${cb}`
    js.async = true
    js.onerror = () => { loading = null; reject(new Error('Could not load Google Maps, check the key and your network')) }
    document.body.appendChild(js)
  })
  return loading
}

// Đổi địa chỉ chữ thành toạ độ bằng Geocoding API, hiểu cả kiểu viết Việt Nam như "39/7/32 Phú Thọ, P1, Q11"
export async function geocodeGoogle(address: string): Promise<{ name: string; lat: number; lng: number }[]> {
  const maps = await loadGoogleMaps()
  const geocoder = new maps.Geocoder()
  return new Promise((resolve, reject) => {
    geocoder.geocode({ address, region: 'VN', componentRestrictions: { country: 'VN' } }, (rs: any[] | null, status: string) => {
      if (status === 'ZERO_RESULTS') return resolve([])
      if (status !== 'OK' || !rs) return reject(new Error(status))
      resolve(rs.slice(0, 5).map((r) => ({ name: r.formatted_address, lat: r.geometry.location.lat(), lng: r.geometry.location.lng() })))
    })
  })
}
