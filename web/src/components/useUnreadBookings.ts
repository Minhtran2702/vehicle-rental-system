import { useCallback, useEffect, useState } from 'react'
import { unreadBookingRefs } from '../api/notify'

/** Danh sách mã đơn đang có thông báo mới. Tự cập nhật mỗi 30 giây và khi có sự kiện 'vrs-notifications-changed'. */
export default function useUnreadBookings(enabled = true) {
  const [refs, setRefs] = useState<string[]>([])
  const load = useCallback(() => { unreadBookingRefs().then(setRefs).catch(() => {}) }, [])
  useEffect(() => {
    if (!enabled) { setRefs([]); return }
    load()
    const t = setInterval(load, 30000)
    window.addEventListener('vrs-notifications-changed', load)
    return () => { clearInterval(t); window.removeEventListener('vrs-notifications-changed', load) }
  }, [enabled, load])
  return refs
}
