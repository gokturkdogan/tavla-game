import { CanvasTexture, SRGBColorSpace, NoColorSpace, type DataTexture } from 'three'
import { normals } from './textures'

/** -1..1 aralığında çizen kalem. +x sağ, +y izleyene doğrudur, doku yüzeye aynalanmadan serilir. */
export type Pen = CanvasRenderingContext2D
export type Tones<T extends string> = Readonly<Record<T, string>>
/** Aynı çizim renk, yükseklik, parlaklık ve ışıma için ayrı tonlarla yeniden çekilir. */
export type Drawing<T extends string> = (pen: Pen, tones: Tones<T>) => void

export const TURN = 2 * Math.PI

function sheet(size: number, draw: (pen: Pen) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.setTransform(size / 2, 0, 0, size / 2, size / 2, size / 2)
  pen.lineCap = pen.lineJoin = 'round'
  draw(pen)
  return canvas
}

export function drawnTexture<T extends string>(size: number, anisotropy: number, draw: Drawing<T>, tones: Tones<T>, color = true): CanvasTexture {
  const map = new CanvasTexture(sheet(size, pen => draw(pen, tones)))
  // Satır sırası veri dokularıyla aynı kalır, renk ile oyma üst üste oturur.
  map.flipY = false
  map.colorSpace = color ? SRGBColorSpace : NoColorSpace
  map.anisotropy = anisotropy
  return map
}

/** Gri tonlu çizimden oyma. Kenarlar `soft` piksel yumuşatılır, keski izi gibi eğim kalır. */
export function carvedTexture<T extends string>(size: number, anisotropy: number, draw: Drawing<T>, depth: Readonly<Record<T, number>>, strength: number, soft = 1): DataTexture {
  const tones = Object.fromEntries(Object.entries<number>(depth).map(([tone, value]) => [tone, grey(value)])) as Record<T, string>
  const { data } = sheet(size, pen => draw(pen, tones)).getContext('2d')!.getImageData(0, 0, size, size)
  let height = Float32Array.from({ length: size * size }, (_, i) => data[i * 4]! / 255)
  const clamp = (value: number) => Math.min(size - 1, Math.max(0, value))
  for (let pass = 0; pass < soft; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      const from = height
      height = from.map((value, i) => {
        const [x, y] = [i % size, Math.floor(i / size)]
        return value / 2 + (from[clamp(y - dy) * size + clamp(x - dx)]! + from[clamp(y + dy) * size + clamp(x + dx)]!) / 4
      })
    }
  }
  return normals(size, size, anisotropy, height, strength)
}

const grey = (value: number) => channels(value, value, value)
export const channels = (...values: [number, number, number]) => `rgb(${values.map(value => Math.round(value * 255)).join(' ')})`

export function fill(pen: Pen, tone: string) {
  pen.fillStyle = tone
  pen.fillRect(-1, -1, 2, 2)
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
