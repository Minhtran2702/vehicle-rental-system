/**
 * Nhận diện ảnh có phải ô tô không, chạy ngay trong trình duyệt (TensorFlow.js + mô hình COCO-SSD), không cần máy chủ hay API key.
 * Mô hình trả về từng vật thể kèm độ tin cậy; lấy điểm cao nhất của các lớp xe 4 bánh (car / truck / bus).
 * Mô hình tải một lần từ CDN lúc dùng lần đầu rồi giữ trong bộ nhớ (cần có mạng).
 */
export const CAR_MIN_PERCENT = 65

const TF_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js'
const COCO_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'
const CAR_CLASSES = new Set(['car', 'truck', 'bus'])

type Detector = { detect: (img: HTMLImageElement, maxBoxes?: number, minScore?: number) => Promise<{ class: string; score: number }[]> }
let modelPromise: Promise<Detector> | null = null

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return }
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('load'))
    document.head.appendChild(s)
  })
}

function getModel(): Promise<Detector> {
  if (!modelPromise) {
    modelPromise = (async () => {
      const w = window as unknown as { tf?: unknown; cocoSsd?: { load: (o?: object) => Promise<Detector> } }
      if (!w.tf) await loadScript(TF_URL)
      if (!w.cocoSsd) await loadScript(COCO_URL)
      return w.cocoSsd!.load({ base: 'lite_mobilenet_v2' })
    })().catch((e) => { modelPromise = null; throw e })
  }
  return modelPromise
}

function readImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được file ảnh')) }
    img.src = url
  })
}

/** Trả về phần trăm giống ô tô (0 - 100). */
export async function carPercent(file: File): Promise<number> {
  let model: Detector
  try { model = await getModel() } catch { throw new Error('Không tải được bộ nhận diện ô tô (cần kết nối mạng). Vui lòng thử lại.') }
  const img = await readImage(file)
  const found = await model.detect(img, 10, 0.05)
  const best = found.filter((f) => CAR_CLASSES.has(f.class)).reduce((m, f) => Math.max(m, f.score), 0)
  return Math.round(best * 100)
}

/** Lỗi riêng cho ảnh không đủ giống ô tô, mang theo file và % để hiện thông báo đẹp. */
export class CarCheckError extends Error {
  file: File
  percent: number
  constructor(file: File, percent: number) {
    super(`"${file.name}" chỉ giống ô tô ${percent}% (cần từ ${CAR_MIN_PERCENT}% trở lên). Hãy chọn ảnh chụp rõ chiếc xe.`)
    this.file = file
    this.percent = percent
  }
}

/** Một ảnh bị từ chối để hiện trong hộp thông báo. */
export interface RejectedImage { name: string; preview: string | null; percent: number | null; message: string }

export function toRejected(file: File, err: unknown): RejectedImage {
  let preview: string | null = null
  try { preview = URL.createObjectURL(file) } catch { /* bỏ qua */ }
  if (err instanceof CarCheckError) return { name: file.name, preview, percent: err.percent, message: 'Không giống ô tô' }
  return { name: file.name, preview, percent: null, message: err instanceof Error ? err.message : 'Không tải lên được' }
}

/** Ném lỗi nếu ảnh không đủ giống ô tô. */
export async function requireCar(file: File): Promise<void> {
  const pct = await carPercent(file)
  if (pct < CAR_MIN_PERCENT) throw new CarCheckError(file, pct)
}
