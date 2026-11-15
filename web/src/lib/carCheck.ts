export const CAR_MIN_PERCENT = 65

const TF_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js'
const COCO_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'
const CAR_CLASSES = new Set(['car', 'truck', 'bus'])

type Detector = { detect: (img: HTMLImageElement, maxBoxes?: number, minScore?: number) => Promise<{ class: string; score: number }[]> }
const models: Record<string, Promise<Detector>> = {}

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

type TfLike = { setBackend: (b: string) => Promise<boolean>; ready: () => Promise<void> }

/** Nạp mô hình cho một backend của TensorFlow.js ("webgl" dùng card đồ hoạ, "cpu" chậm hơn nhưng chạy được mọi máy). */
async function getModel(backend: string): Promise<Detector> {
  const w = window as unknown as { tf?: TfLike; cocoSsd?: { load: (o?: object) => Promise<Detector> } }
  if (!w.tf) await loadScript(TF_URL)
  if (!w.cocoSsd) await loadScript(COCO_URL)
  await w.tf!.setBackend(backend)
  await w.tf!.ready()
  if (!models[backend]) {
    models[backend] = w.cocoSsd!.load({ base: 'lite_mobilenet_v2' }).catch((e) => { delete models[backend]; throw e })
  }
  return models[backend]
}

function readImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read the image file')) }
    img.src = url
  })
}

/** Trả về phần trăm giống ô tô (0 - 100). Một số máy chạy webgl cho kết quả rỗng nên nếu không thấy gì thì thử lại bằng cpu. */
export async function carPercent(file: File): Promise<number> {
  const img = await readImage(file)
  let best = 0
  for (const backend of ['webgl', 'cpu']) {
    let found: { class: string; score: number }[]
    try {
      const model = await getModel(backend)
      found = await model.detect(img, 10, 0.05)
    } catch {
      if (backend === 'cpu') throw new Error('Could not load the car recognition model (a network connection is required). Please try again.')
      continue
    }
    console.debug(`[carCheck] ${backend}:`, found.map((f) => `${f.class} ${Math.round(f.score * 100)}%`).join(', ') || 'nothing found')
    best = found.filter((f) => CAR_CLASSES.has(f.class)).reduce((m, f) => Math.max(m, f.score), 0)
    if (found.length > 0) break
  }
  return Math.round(best * 100)
}

/** Lỗi riêng cho ảnh không đủ giống ô tô, mang theo file và % để hiện thông báo đẹp. */
export class CarCheckError extends Error {
  file: File
  percent: number
  constructor(file: File, percent: number) {
    super(`"${file.name}" is not a car photo. Please choose a photo that clearly shows the car.`)
    this.file = file
    this.percent = percent
  }
}

/** Một ảnh bị từ chối để hiện trong hộp thông báo. */
export interface RejectedImage { name: string; preview: string | null; percent: number | null; message: string }

export function toRejected(file: File, err: unknown): RejectedImage {
  let preview: string | null = null
  try { preview = URL.createObjectURL(file) } catch { /* bỏ qua */ }
  if (err instanceof CarCheckError) return { name: file.name, preview, percent: err.percent, message: 'This is not a car photo' }
  return { name: file.name, preview, percent: null, message: err instanceof Error ? err.message : 'Upload failed' }
}

/** Ném lỗi nếu ảnh không đủ giống ô tô. */
export async function requireCar(file: File): Promise<void> {
  const pct = await carPercent(file)
  if (pct < CAR_MIN_PERCENT) throw new CarCheckError(file, pct)
}
