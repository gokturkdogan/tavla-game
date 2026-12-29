import {
  CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three'
import { tileFbm, tileNoise } from './noise'

type Rgb = readonly [number, number, number]
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp = (value: number) => Math.min(1, Math.max(0, value))

function texture(width: number, height: number, anisotropy: number, color: boolean, pixel: (x: number, y: number) => Rgb): DataTexture {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rgb = pixel(x, y)
      const at = (y * width + x) * 4
      for (let i = 0; i < 3; i++) data[at + i] = Math.round(clamp(rgb[i]!) * 255)
      data[at + 3] = 255
    }
  }
  const map = new DataTexture(data, width, height, RGBAFormat)
  map.colorSpace = color ? SRGBColorSpace : NoColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = anisotropy
  map.needsUpdate = true
  return map
}

/** Yükseklik alanından teğet uzayında normal haritası. Kenarlar döşemeye uygun sarılır. */
export function normals(width: number, height: number, anisotropy: number, field: Float32Array, strength: number): DataTexture {
  const at = (x: number, y: number) => field[((y + height) % height) * width + ((x + width) % width)]!
  return texture(width, height, anisotropy, false, (x, y) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength
    const dy = (at(x, y - 1) - at(x, y + 1)) * strength
    const length = Math.hypot(dx, dy, 1)
    return [dx / length / 2 + 0.5, dy / length / 2 + 0.5, 1 / length / 2 + 0.5]
  })
}

function field(width: number, height: number, value: (u: number, v: number) => number): Float32Array {
  const out = new Float32Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[y * width + x] = value(x / width, y / height)
  return out
}

/** Ahşap: damar u boyunca akar. Ceviz rengi, boyalı kakmalar için açık damar, pürüz ve normal. */
export function woodTextures(anisotropy: number) {
  const [w, h] = [1024, 256]
  const tone = field(w, h, (u, v) => {
    const bend = tileFbm(u, v, 2, 3, 3, 11)
    const rings = 0.5 + 0.5 * Math.sin((v * 5 + bend * 1.6) * 2 * Math.PI)
    const fibre = tileFbm(u, v, 6, 64, 3, 23)
    return 0.5 * rings * rings + 0.5 * fibre
  })
  // Uzun ince gözenekler, yalnız gürültünün tepelerinde.
  const pores = field(w, h, (u, v) => clamp((tileNoise(u * 72, v * 128, 72, 128, 47) - 0.8) * 4))
  const height = tone.map((value, i) => value * 0.3 - pores[i]! * 0.3)
  const dark: Rgb = [0.2, 0.105, 0.07]
  const middle: Rgb = [0.4, 0.235, 0.155]
  const light: Rgb = [0.58, 0.375, 0.25]
  const index = (x: number, y: number) => y * w + x
  return {
    walnut: texture(w, h, anisotropy, true, (x, y) => {
      const t = tone[index(x, y)]!
      const base = t < 0.5 ? mix(dark, middle, t * 2) : mix(middle, light, t * 2 - 1)
      return mix(base, dark, pores[index(x, y)]! * 0.45)
    }),
    veneer: texture(w, h, anisotropy, true, (x, y) => {
      const value = 0.82 + 0.2 * tone[index(x, y)]! - 0.1 * pores[index(x, y)]!
      return [value, value, value]
    }),
    roughness: texture(w, h, anisotropy, false, (x, y) => {
      const value = 0.4 + 0.14 * (1 - tone[index(x, y)]!) + 0.2 * pores[index(x, y)]!
      return [value, value, value]
    }),
    normal: normals(w, h, anisotropy, height, 0.7),
  }
}

/** Keçe: yönsüz kısa lif. */
export function feltTextures(anisotropy: number) {
  const size = 256
  const fibre = field(size, size, (u, v) => 0.8 * tileFbm(u, v, 64, 64, 2, 5) + 0.2 * tileFbm(u, v, 9, 9, 3, 9))
  return {
    color: texture(size, size, anisotropy, true, (x, y) => {
      const value = 0.78 + 0.3 * fibre[y * size + x]!
      return [value, value, value]
    }),
    normal: normals(size, size, anisotropy, fibre, 1.2),
  }
}

/** Sedef: hafif pembe, yeşil ve mavi yansıma bantları. Pulun üstüne düz izdüşümle serilir. */
export function pearlTexture(anisotropy: number) {
  const size = 256
  return texture(size, size, anisotropy, true, (x, y) => {
    const u = x / size
    const v = y / size
    const flow = tileFbm(u, v, 3, 2, 4, 31)
    const wave = (shift: number) => 0.5 + 0.5 * Math.sin((flow * 3.2 + v * 1 + shift) * 2 * Math.PI)
    const shade = 0.94 + 0.06 * tileFbm(u, v, 10, 6, 3, 37)
    return [shade * (0.93 + 0.07 * wave(0)), shade * (0.93 + 0.06 * wave(0.36)), shade * (0.91 + 0.08 * wave(0.68))]
  })
}

/** Yuvarlatılmış dikdörtgenin dışına doğru sönen temas gölgesi. Renk değil alfa taşır. */
export function shadowTexture(inside: number): DataTexture {
  const size = 64
  const map = texture(size, size, 1, false, () => [0, 0, 0])
  const data = map.image.data as Uint8Array
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = Math.abs((x + 0.5) / size * 2 - 1)
      const py = Math.abs((y + 0.5) / size * 2 - 1)
      const distance = Math.hypot(Math.max(0, px - inside), Math.max(0, py - inside)) / (1 - inside)
      data[(y * size + x) * 4 + 3] = Math.round(255 * clamp(1 - distance) ** 2)
    }
  }
  return map
}

/** Sıcak içecekten yükselen duman lekesi. */
export function steamTexture(): DataTexture {
  const map = shadowTexture(0)
  const data = map.image.data as Uint8Array
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] = 236
  return map
}

/** El sonunda masanın üstünden geçen ışık bandı. Kenarları saydamdır, kaydırılınca bant dışarıda kalır. */
export function glintTexture(): DataTexture {
  const size = 128
  const data = new Uint8Array(size * 4).fill(255)
  for (let x = 0; x < size; x++) {
    const away = Math.abs((x + 0.5) / size * 2 - 1)
    data[x * 4 + 3] = Math.round(255 * (0.6 * clamp(1 - away) ** 2 + 0.4 * clamp(1 - away * 5) ** 2))
  }
  data[3] = data[size * 4 - 1] = 0
  const map = new DataTexture(data, size, 1, RGBAFormat)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

/** Yığın sayısı rozeti: petrol zemin, pirinç çerçeve, sedef rakam. */
export function badgeTexture(count: number, colors: { back: string; line: string; text: string }): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  context.beginPath()
  context.arc(64, 64, 57, 0, 2 * Math.PI)
  context.fillStyle = colors.back
  context.fill()
  context.lineWidth = 8
  context.strokeStyle = colors.line
  context.stroke()
  context.fillStyle = colors.text
  context.font = '700 70px system-ui, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(String(count), 64, 69)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}
