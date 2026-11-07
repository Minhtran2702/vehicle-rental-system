/* eslint-disable @typescript-eslint/no-explicit-any */
// Goong (bản đồ của Việt Nam). Hai key khác nhau, đặt trong web/.env.development.local:
//   VITE_GOONG_MAPTILES_KEY=...  (Maptiles Key, để vẽ bản đồ)
//   VITE_GOONG_API_KEY=...       (API Key, để tìm địa chỉ)
const env = import.meta.env as Record<string, string | undefined>
export const GOONG_MAPTILES_KEY = env.VITE_GOONG_MAPTILES_KEY ?? ''
export const GOONG_API_KEY = env.VITE_GOONG_API_KEY ?? ''
export const hasGoongMap = GOONG_MAPTILES_KEY.length > 0
export const hasGoongSearch = GOONG_API_KEY.length > 0

const JS = 'https://cdn.jsdelivr.net/npm/@goongmaps/goong-js@1.0.9/dist/goong-js.js'
const CSS = 'https://cdn.jsdelivr.net/npm/@goongmaps/goong-js@1.0.9/dist/goong-js.css'

let loading: Promise<any> | null = null
export function loadGoong(): Promise<any> {
  const w = window as any
  if (w.goongjs) return Promise.resolve(w.goongjs)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = CSS
    document.head.appendChild(css)
    const js = document.createElement('script')
    js.src = JS
    js.onload = () => { w.goongjs.accessToken = GOONG_MAPTILES_KEY; resolve(w.goongjs) }
    js.onerror = () => { loading = null; reject(new Error('Could not load the Goong map')) }
    document.body.appendChild(js)
  })
  return loading
}

export type GoongPrediction = { description: string; placeId: string }

// Gợi ý địa chỉ khi gõ (hiểu cả kiểu viết Việt Nam). Response giống Google Places.
export async function goongAutocomplete(input: string): Promise<GoongPrediction[]> {
  const url = `https://rsapi.goong.io/Place/AutoComplete?api_key=${encodeURIComponent(GOONG_API_KEY)}&input=${encodeURIComponent(input)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('goong ' + res.status)
  const data = await res.json()
  return (data.predictions ?? []).slice(0, 6).map((p: any) => ({ description: p.description, placeId: p.place_id }))
}

// Lấy toạ độ của một địa chỉ đã chọn từ gợi ý
export async function goongPlaceLatLng(placeId: string): Promise<{ lat: number; lng: number } | null> {
  const url = `https://rsapi.goong.io/Place/Detail?api_key=${encodeURIComponent(GOONG_API_KEY)}&place_id=${encodeURIComponent(placeId)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('goong ' + res.status)
  const data = await res.json()
  const loc = data.result?.geometry?.location
  return loc ? { lat: Number(loc.lat), lng: Number(loc.lng) } : null
}
