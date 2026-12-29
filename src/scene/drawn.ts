import { CanvasTexture, RepeatWrapping, SRGBColorSpace, NoColorSpace, type DataTexture } from 'three'
import { normals } from './textures'

/** -1..1 aralığında çizen kalem. +x sağ, +y izleyene doğrudur, doku yüzeye aynalanmadan serilir. */
export type Pen = CanvasRenderingContext2D
export type Tones<T extends string> = Readonly<Record<T, string>>
/** Aynı çizim renk, yükseklik, parlaklık ve ışıma için ayrı tonlarla yeniden çekilir. */
export type Drawing<T extends string> = (pen: Pen, tones: Tones<T>) => void

export const TURN = 2 * Math.PI

/** Çizim kâğıdı: piksel boyu, bir birimin piksel karşılığı ve başlangıç noktasının yeri. `repeat` döşemedir. */
export type Paper = { readonly width: number; readonly height: number; readonly scale: number; readonly x: number; readonly y: number; readonly repeat?: boolean }
/** Sayı verilirse kâğıt karedir ve kenarları -1 ile 1'dir. */
const paperOf = (paper: number | Paper): Paper =>
  (typeof paper === 'number' ? { width: paper, height: paper, scale: paper / 2, x: paper / 2, y: paper / 2 } : paper)

function sheet({ width, height, scale, x, y }: Paper, draw: (pen: Pen) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.setTransform(scale, 0, 0, scale, x, y)
  pen.lineCap = pen.lineJoin = 'round'
  draw(pen)
  return canvas
}

export function drawnTexture<T extends string>(size: number | Paper, anisotropy: number, draw: Drawing<T>, tones: Tones<T>, color = true): CanvasTexture {
  const paper = paperOf(size)
  const map = new CanvasTexture(sheet(paper, pen => draw(pen, tones)))
  if (paper.repeat) map.wrapS = map.wrapT = RepeatWrapping
  // Satır sırası veri dokularıyla aynı kalır, renk ile oyma üst üste oturur.
  map.flipY = false
  map.colorSpace = color ? SRGBColorSpace : NoColorSpace
  map.anisotropy = anisotropy
  return map
}

/** Gri tonlu çizimden oyma. Kenarlar `soft` piksel yumuşatılır, keski izi gibi eğim kalır. */
export function carvedTexture<T extends string>(size: number | Paper, anisotropy: number, draw: Drawing<T>, depth: Readonly<Record<T, number>>, strength: number, soft = 1): DataTexture {
  const tones = Object.fromEntries(Object.entries<number>(depth).map(([tone, value]) => [tone, grey(value)])) as Record<T, string>
  const paper = paperOf(size)
  const { width, height: rows } = paper
  const { data } = sheet(paper, pen => draw(pen, tones)).getContext('2d')!.getImageData(0, 0, width, rows)
  let height = Float32Array.from({ length: width * rows }, (_, i) => data[i * 4]! / 255)
  const clamp = (value: number, count: number) => Math.min(count - 1, Math.max(0, value))
  for (let pass = 0; pass < soft; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      const from = height
      height = from.map((value, i) => {
        const [x, y] = [i % width, Math.floor(i / width)]
        return value / 2 + (from[clamp(y - dy, rows) * width + clamp(x - dx, width)]! + from[clamp(y + dy, rows) * width + clamp(x + dx, width)]!) / 4
      })
    }
  }
  return normals(width, rows, anisotropy, height, strength)
}

const grey = (value: number) => channels(value, value, value)
export const channels = (...values: [number, number, number]) => `rgb(${values.map(value => Math.round(value * 255)).join(' ')})`

export function fill(pen: Pen, tone: string) {
  pen.fillStyle = tone
  pen.fillRect(-1, -1, 2, 2)
}
/** Kâğıdın tamamını boyar, boyu ne olursa olsun. */
export function flood(pen: Pen, tone: string) {
  pen.save()
  pen.resetTransform()
  pen.fillStyle = tone
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
  pen.restore()
}
export function disc(pen: Pen, x: number, y: number, r: number, tone: string) {
  pen.beginPath()
  pen.arc(x, y, r, 0, TURN)
  pen.fillStyle = tone
  pen.fill()
}
export function ring(pen: Pen, r: number, width: number, tone: string) {
  pen.beginPath()
  pen.arc(0, 0, r, 0, TURN)
  pen.lineWidth = width
  pen.strokeStyle = tone
  pen.stroke()
}
/** Aynı parçayı merkez çevresinde `count` kez çizer. */
export function around(pen: Pen, count: number, part: (index: number) => void, turn = 0) {
  for (let i = 0; i < count; i++) {
    pen.save()
    pen.rotate(turn + TURN * i / count)
    part(i)
    pen.restore()
  }
}
export function shape(pen: Pen, points: readonly (readonly [number, number])[], look: { fill?: string; line?: string; width?: number }, closed = true) {
  pen.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)))
  if (closed) pen.closePath()
  paint(pen, look)
}
/** Kurulmuş yolu boyar. */
export function paint(pen: Pen, { fill: inside, line, width = 0.03 }: { fill?: string; line?: string; width?: number }) {
  if (inside) {
    pen.fillStyle = inside
    pen.fill()
  }
  if (line) {
    pen.lineWidth = width
    pen.strokeStyle = line
    pen.stroke()
  }
}
/** Dönüşümlü iç ve dış köşeler: yıldız, güneş, dişli kenar. */
export const spokes = (count: number, outer: number, inner: number, turn = -Math.PI / 2) =>
  Array.from({ length: count * 2 }, (_, i): [number, number] => {
    const [r, angle] = [i % 2 === 0 ? outer : inner, turn + Math.PI * i / count]
    return [r * Math.cos(angle), r * Math.sin(angle)]
  })
