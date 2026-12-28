import type { PictureBox } from '@/scene/camera'

// Lobideki masa görselinin son yeri. Maç ekranı masayı oradan devralır, sayfa değişse de tek hareket görülür.

/** Bundan eski veya başka pencere boyunda kalmış yer kullanılmaz. */
const FRESH_MS = 5000
let last: { box: PictureBox; at: number; width: number; height: number } | null = null

/** `object-fit: contain` ile çizilen görselin kutu içindeki gerçek yerini saklar. */
export function leaveTable(image: HTMLImageElement): void {
  const box = image.getBoundingClientRect()
  if (box.width === 0 || box.height === 0) return
  const ratio = (image.naturalWidth || 4) / (image.naturalHeight || 3)
  const width = Math.min(box.width, box.height * ratio)
  const height = width / ratio
  last = {
    box: { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height },
    at: performance.now(), width: window.innerWidth, height: window.innerHeight,
  }
}

export function takeTable(): PictureBox | null {
  const known = last
  last = null
  const fresh = known && performance.now() - known.at < FRESH_MS && known.width === window.innerWidth && known.height === window.innerHeight
  return fresh ? known.box : null
}
