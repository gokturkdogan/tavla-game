import type { MeshPhysicalMaterialParameters } from 'three'
import type { BoardSetId } from '@/shop'
import { checkerSets, type Tone } from './checker-sets'
import { around, disc, flood, paint, shape, spokes, TURN, type Drawing, type Pen } from './drawn'
import { hash } from './noise'

type PerTone<T> = Readonly<Record<Tone, T>>
/** Tahtanın bir yüzü. Çizim dünya birimiyledir, alanı `table.ts` içindeki `PLAN` verir. */
export type Surface = {
  readonly draw: Drawing<Tone>
  readonly tones: PerTone<string>
  /** Pürüz ve metallik. */
  readonly finish: PerTone<readonly [number, number]>
  /** 0 en derin oyuk, 1 en yüksek kabartma. Yoksa yüz düzdür. */
  readonly depth?: PerTone<number>
  /** Karanlıkta da parlayan tonlar. */
  readonly glow?: Partial<PerTone<string>>
  readonly coat?: MeshPhysicalMaterialParameters
}
export type BoardSet = {
  readonly frame: Surface
  /** `woven`: kumaş dokusu görünür. Değilse zemin taş ya da cila gibi düzdür. */
  readonly felt: Surface & { readonly woven: boolean }
  /** Tek ve çift haneler. İkisi birbirinden, üstlerindeki açık ve koyu puldan ve zeminden ayrılır. */
  readonly points: readonly [Surface, Surface]
  /** Çıta, menteşe ve hanelerin kenarı. */
  readonly trim: { readonly color: string; readonly roughness: number; readonly metalness?: number; readonly glow?: string }
  readonly screw: string
  /** Oynama yönünü gösteren ok ve cep kakmasının halkası. */
  readonly accent: string
  /** El sonunda masadan geçen ışık. */
  readonly sweep: string
}

const CLOTH = [1, 0] as const
const THREAD = [0.55, 0.35] as const
const SATIN = [0.5, 0] as const
const GLOSS = [0.22, 0] as const
const GOLD = [0.3, 0.9] as const
const all = <T>(value: T): PerTone<T> => ({ body: value, ink: value, second: value, line: value })

function at(pen: Pen, x: number, y: number, part: () => void, size = 1, turn = 0) {
  pen.save()
  pen.translate(x, y)
  pen.rotate(turn)
  pen.scale(size, size)
  part()
  pen.restore()
}
function veil(pen: Pen, alpha: number, part: () => void) {
  pen.save()
  pen.globalAlpha = alpha
  part()
  pen.restore()
}
function segment(pen: Pen, x0: number, y0: number, x1: number, y1: number, line: string, width: number) {
  pen.beginPath()
  pen.moveTo(x0, y0)
  pen.lineTo(x1, y1)
  paint(pen, { line, width })
}
/** Uçları sivri yaprak, `length` boyunca +x yönünde. */
function leaf(pen: Pen, length: number, wide: number, look: Parameters<typeof paint>[1]) {
  pen.beginPath()
  pen.moveTo(0, 0)
  pen.quadraticCurveTo(length * 0.45, -wide, length, 0)
  pen.quadraticCurveTo(length * 0.45, wide, 0, 0)
  paint(pen, look)
}
/** Merkezden kenara sönen ışık lekesi. */
const haze = (pen: Pen, x: number, y: number, r: number, tone: string, alpha: number) =>
  veil(pen, alpha, () => { for (let i = 12; i > 0; i--) disc(pen, x, y, r * i / 12, tone) })

// Çerçeve: x -1.75..1.75, y -0.44..0.44. Üst yüz ±0.2 içinde, süsün yeri iç kenara yakındır, dış yanda metal çıta geçer.
const RIM = { half: 1.75, edge: 0.44, row: -0.075 }
/** Parçayı döşeme boyunca eşit aralıkla yineler. */
const row = (count: number, part: (x: number, index: number) => void) => {
  for (let i = 0; i < count; i++) part((i + 0.5) / count * 2 * RIM.half - RIM.half, i)
}
const rule = (pen: Pen, y: number, tone: string, width: number) => segment(pen, -2, y, 2, y, tone, width)
/** Döşemede uç uca oturan ahşap damarı. */
function grain(pen: Pen, tone: string, seed: number, count = 46) {
  for (let i = 0; i < count; i++) {
    const y = RIM.edge * (hash(i, 1, seed) * 2 - 1)
    const [sway, phase] = [0.012 + 0.02 * hash(i, 2, seed), TURN * hash(i, 3, seed)]
    veil(pen, 0.12 + 0.3 * hash(i, 4, seed), () => {
      pen.beginPath()
      for (let step = -20; step <= 20; step++) pen.lineTo(step / 20 * RIM.half, y + sway * Math.sin(phase + TURN * step / 20))
      paint(pen, { line: tone, width: 0.003 + 0.009 * hash(i, 5, seed) })
    })
  }
}
/** Kırılarak ilerleyen taş damarı. */
function vein(pen: Pen, x: number, y: number, turn: number, length: number, seed: number, tone: string, width: number) {
  const steps = Math.ceil(length / 0.12)
  let lean = turn
  pen.beginPath()
  pen.moveTo(x, y)
  for (let i = 0; i < steps; i++) {
    lean = turn + 1.5 * (hash(i, seed, 7) - 0.5)
    x += 0.12 * Math.cos(lean)
    y += 0.12 * Math.sin(lean)
    pen.lineTo(x, y)
  }
  paint(pen, { line: tone, width })
}

// Keçe: x -6.68..8.12, z -5.8..5.8. Hanelerin arasında |z| < 1 boş kalır, sol kanatta oynama oku durur.
const WINGS = [-3.63, 3.63] as const
const MEDAL = 0.86
/** Her kanadın ortasında ince çerçeve. */
function panels(pen: Pen, tone: string, width: number, inset = 0) {
  for (const x of WINGS) {
    pen.beginPath()
    pen.roundRect(x - 2.86 + inset, -0.96 + inset, 5.72 - 2 * inset, 1.92 - 2 * inset, 0.3 - inset / 2)
    paint(pen, { line: tone, width })
  }
}
/** Sağ kanadın ortasındaki madalyon, aynı adlı pul takımının oymasıdır. */
function medallion(pen: Pen, tones: PerTone<string>, draw: Drawing<Tone>, rim: string) {
  at(pen, WINGS[1], 0, () => {
    pen.beginPath()
    pen.arc(0, 0, 0.86, 0, TURN)
    pen.save()
    pen.clip()
    draw(pen, tones)
    pen.restore()
    pen.beginPath()
    pen.arc(0, 0, 0.86, 0, TURN)
    paint(pen, { line: rim, width: 0.05 })
  }, MEDAL)
}
/** Madalyonun iki yanına uzanan süs yeri. */
const beside = (part: (side: 1 | -1) => void) => { for (const side of [1, -1] as const) part(side) }

// Hane: x -0.5..0.5, y 0 tabanı, 4.54 ucu. Uca doğru daralır.
const TIP = 4.54
const half = (y: number) => 0.435 * (1 - y / TIP)
const contour = (pen: Pen, inset: number, tone: string, width: number) =>
  shape(pen, [[-0.435 + inset, inset * 0.9], [0.435 - inset, inset * 0.9], [0, TIP - inset * 10.4]], { line: tone, width })

/* --- Gül ağacı --- */
function bloom(pen: Pen, r: number, inside: string, line: string) {
  for (const [count, reach, size, turn] of [[5, 0.62, 0.42, 0], [5, 0.36, 0.34, 0.6], [3, 0.16, 0.26, 0.2]] as const) {
    around(pen, count, () => {
      pen.beginPath()
      pen.ellipse(0, -reach * r, size * r, size * r * 0.86, 0, 0, TURN)
      paint(pen, { fill: inside, line, width: 0.09 * r })
    }, turn)
  }
  disc(pen, 0, 0, 0.1 * r, line)
}
const roseFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  grain(pen, second, 3)
  rule(pen, -0.195, line, 0.012)
  pen.beginPath()
  for (let i = -70; i <= 70; i++) pen.lineTo(i / 40, RIM.row + 0.035 * Math.sin(TURN * i / 40 * 2))
  paint(pen, { line, width: 0.013 })
  row(7, x => {
    for (const side of [1, -1]) at(pen, x + side * 0.13, RIM.row, () => leaf(pen, 0.11, 0.045, { fill: line }), 1, side > 0 ? -0.5 : Math.PI - 0.5)
    at(pen, x, RIM.row, () => bloom(pen, 0.085, ink, line))
  })
}
const roseFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, line, 0.03)
  panels(pen, second, 0.014, 0.08)
  beside(side => at(pen, WINGS[1] + side * 0.9, 0, () => {
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.bezierCurveTo(side * 0.5, -0.35, side * 0.9, 0.35, side * 1.45, 0)
    paint(pen, { line, width: 0.03 })
    for (const [x, y, turn] of [[0.35, -0.12, -1.1], [0.55, -0.02, 0.9], [0.85, 0.1, -0.8], [1.1, 0.12, 0.8]] as const) {
      at(pen, side * x, y, () => leaf(pen, 0.26, 0.1, { fill: second }), 1, side > 0 ? turn : Math.PI - turn)
    }
    at(pen, side * 1.5, 0, () => bloom(pen, 0.17, ink, line))
  }))
  medallion(pen, { body, ink, second, line }, checkerSets['pul-gul'].draw, line)
}
const rosePoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  contour(pen, 0.075, line, 0.018)
  pen.beginPath()
  for (let i = 0; i <= 40; i++) pen.lineTo(0.05 * (1 - i / 40) * Math.sin(i / 40 * 3 * TURN), 0.75 + 2.7 * i / 40)
  paint(pen, { line: second, width: 0.028 })
  for (let i = 0; i < 9; i++) {
    const y = 1 + i * 0.28
    at(pen, 0, y, () => leaf(pen, 0.75 * half(y), 0.3 * half(y), { fill: second }), 1, i % 2 ? 0.75 : Math.PI - 0.75)
  }
  at(pen, 0, 0.55, () => bloom(pen, 0.24, ink, line))
}

/* --- Gece mavisi --- */
const crescent = (pen: Pen, r: number, tone: string) => {
  pen.beginPath()
  pen.arc(0, 0, r, 0.7, TURN - 0.7)
  pen.arc(r * 0.42, 0, r * 0.74, TURN - 1.05, 1.05, true)
  paint(pen, { fill: tone })
}
const nightFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  rule(pen, -0.19, line, 0.014)
  rule(pen, 0.035, line, 0.01)
  row(7, (x, i) => {
    at(pen, x, RIM.row, () => (i % 2 ? crescent(pen, 0.07, line) : shape(pen, spokes(8, 0.088, 0.036), { fill: line })))
    at(pen, x + 0.25, RIM.row, () => shape(pen, spokes(4, 0.045, 0.014), { fill: second }))
    for (const side of [1, -1]) disc(pen, x + side * 0.15, RIM.row, 0.01, second)
  })
  for (let i = 0; i < 60; i++) disc(pen, RIM.half * (hash(i, 1, 5) * 2 - 1), 0.17 + 0.24 * hash(i, 2, 5), 0.004 + 0.006 * hash(i, 3, 5), ink)
}
const nightFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  for (let i = 0; i < 420; i++) disc(pen, -6.7 + 14.9 * hash(i, 1, 8), 11.6 * hash(i, 2, 8) - 5.8, 0.008 + 0.022 * hash(i, 3, 8) ** 3, second)
  panels(pen, line, 0.028)
  beside(side => {
    for (const [x, y, r] of [[1.25, 0, 0.2], [1.75, -0.34, 0.09], [1.75, 0.34, 0.09], [2.2, 0, 0.13]] as const) {
      at(pen, WINGS[1] + side * x, y, () => shape(pen, spokes(r > 0.15 ? 8 : 4, r, r * 0.36), { fill: line }))
    }
  })
  medallion(pen, { body, ink, second: line, line }, checkerSets['pul-yildiz'].draw, line)
}
const nightPoint: Drawing<Tone> = (pen, { body, ink, line }) => {
  flood(pen, body)
  contour(pen, 0.075, line, 0.016)
  at(pen, 0, 0.5, () => crescent(pen, 0.2, ink), 1, Math.PI / 2)
  for (let i = 0; i < 9; i++) {
    const y = 0.98 + 0.36 * i - 0.012 * i * i
    at(pen, 0, y, () => shape(pen, spokes(i % 2 ? 4 : 8, 0.62 * half(y), 0.22 * half(y)), { fill: i % 2 ? line : ink }))
  }
}

/* --- İznik çinisi --- */
/** Ucu -y yönünde, boyu 1 olan lale. */
function tulip(pen: Pen, inside: string, line: string, width: number) {
  pen.beginPath()
  pen.moveTo(0, 0)
  pen.bezierCurveTo(0.52, -0.06, 0.46, -0.52, 0.36, -0.92)
  pen.quadraticCurveTo(0.17, -0.78, 0.15, -0.6)
  pen.quadraticCurveTo(0.12, -0.84, 0, -1)
  pen.quadraticCurveTo(-0.12, -0.84, -0.15, -0.6)
  pen.quadraticCurveTo(-0.17, -0.78, -0.36, -0.92)
  pen.bezierCurveTo(-0.46, -0.52, -0.52, -0.06, 0, 0)
  paint(pen, { fill: inside, line, width })
}
const tileFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  rule(pen, -0.21, second, 0.05)
  rule(pen, 0.035, second, 0.014)
  row(7, (x, i) => {
    if (i % 2) {
      at(pen, x, RIM.row, () => {
        around(pen, 6, () => { pen.beginPath(); pen.ellipse(0, -0.052, 0.024, 0.036, 0, 0, TURN); paint(pen, { fill: second }) })
        disc(pen, 0, 0, 0.026, ink)
      })
    } else at(pen, x, RIM.row + 0.085, () => tulip(pen, ink, second, 0.05), 0.17)
    for (const side of [1, -1]) at(pen, x + side * 0.09, RIM.row + 0.05, () => leaf(pen, 0.17, 0.05, { fill: line }), 1, side > 0 ? -0.55 : Math.PI + 0.55)
  })
  // Dış yanda kaş kemer dizisi.
  row(14, x => {
    pen.beginPath()
    pen.arc(x, 0.3, 0.1, Math.PI, TURN)
    paint(pen, { line: second, width: 0.02 })
    disc(pen, x, 0.27, 0.022, line)
  })
}
const tileFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, second, 0.04)
  panels(pen, line, 0.02, 0.09)
  beside(side => at(pen, WINGS[1] + side * 0.95, 0, () => {
    for (const lean of [0.5, -0.5]) {
      pen.beginPath()
      pen.moveTo(0, 0)
      pen.quadraticCurveTo(side * 0.6, lean * 0.9, side * 1.15, lean * 0.7)
      paint(pen, { line, width: 0.03 })
      at(pen, side * 1.12, lean * 0.7, () => tulip(pen, ink, second, 0.06), 0.36, side * (Math.PI / 2 - lean * 0.3))
      at(pen, side * 0.42, lean * 0.42, () => leaf(pen, 0.42, 0.12, { fill: line }), 1, side > 0 ? -lean * 0.3 : Math.PI + lean * 0.3)
    }
    at(pen, side * 0.35, 0, () => tulip(pen, ink, second, 0.05), 0.5, side * Math.PI / 2)
  }))
  medallion(pen, { body: second, ink, second: body, line: second }, checkerSets['pul-lale'].draw, line)
}
const tilePoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  contour(pen, 0.07, line, 0.022)
  segment(pen, 0, 0.4, 0, 3.7, second, 0.024)
  for (const [y, size] of [[0.32, 0.62], [1.28, 0.46], [2.08, 0.34], [2.74, 0.24], [3.26, 0.16]] as const) {
    for (const side of [1, -1]) at(pen, 0, y - 0.02, () => leaf(pen, size * 0.72, size * 0.2, { fill: second }), 1, side > 0 ? 1.05 : Math.PI - 1.05)
    at(pen, 0, y, () => tulip(pen, ink, line, 0.05), size, Math.PI)
  }
}

/* --- Sedef kakma --- */
const diamond = (pen: Pen, x: number, y: number, w: number, h: number, look: Parameters<typeof shape>[2]) => shape(pen, [[x, y - h], [x + w, y], [x, y + h], [x - w, y]], look)
const inlayFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  grain(pen, second, 9, 30)
  rule(pen, -0.2, line, 0.012)
  rule(pen, 0.045, line, 0.012)
  row(14, (x, i) => {
    diamond(pen, x, RIM.row, 0.105, 0.1, { fill: i % 2 ? ink : second, line, width: 0.008 })
    diamond(pen, x, RIM.row, 0.042, 0.04, { fill: i % 2 ? second : ink })
    for (const side of [1, -1]) shape(pen, [[x + 0.125, RIM.row + side * 0.02], [x + 0.2, RIM.row + side * 0.1], [x + 0.05, RIM.row + side * 0.1]], { fill: side > 0 ? ink : second })
  })
  row(28, (x, i) => diamond(pen, x, 0.27, 0.045, 0.045, { fill: i % 2 ? ink : second }))
}
const inlayFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, line, 0.026)
  panels(pen, ink, 0.05, 0.1)
  beside(side => {
    for (const [x, r] of [[1.2, 0.3], [1.72, 0.2], [2.08, 0.13], [2.34, 0.08]] as const) {
      diamond(pen, WINGS[1] + side * x, 0, r * 0.8, r, { fill: ink, line, width: 0.02 })
      diamond(pen, WINGS[1] + side * x, 0, r * 0.4, r * 0.5, { fill: second })
    }
  })
  medallion(pen, { body: second, ink: line, second: ink, line: ink }, checkerSets['pul-telkari'].draw, line)
}
const inlayPoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  contour(pen, 0.06, line, 0.016)
  for (let y = 0.34, i = 0; y < 3.9; i++) {
    const w = 0.66 * half(y)
    const h = Math.max(0.05, w * 0.92)
    diamond(pen, 0, y, w, h, { fill: i % 2 ? ink : second, line, width: 0.012 })
    diamond(pen, 0, y, w * 0.45, h * 0.45, { fill: i % 2 ? second : ink })
    for (const side of [1, -1]) shape(pen, [[side * w * 0.24, y + h], [side * w * 1.02, y + h * 0.35], [side * w * 0.92, y + h * 1.55]], { fill: ink })
    y += 2 * h * 0.96
  }
}

/* --- Beyaz mermer --- */
const stoneFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  // Damar döşemenin iki ucunda kesilmesin diye bir döşeme sağa ve sola da çizilir.
  for (let i = 0; i < 15; i++) {
    for (const shift of [-2, 0, 2]) {
      const [x, y] = [RIM.half * (shift + 2 * hash(i, 1, 4) - 1), RIM.edge * (2 * hash(i, 2, 4) - 1)]
      veil(pen, 0.45 + 0.4 * hash(i, 5, 4), () => vein(pen, x, y, 0.5 + 0.5 * hash(i, 3, 4), 0.9, i, i % 4 === 0 ? line : ink, 0.006 + 0.022 * hash(i, 4, 4)))
    }
  }
  rule(pen, -0.19, second, 0.012)
}
const stoneFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  for (let i = 0; i < 46; i++) {
    veil(pen, 0.25 + 0.5 * hash(i, 5, 6), () => vein(pen, -7 + 15.5 * hash(i, 1, 6), -5.8 + 11.6 * hash(i, 2, 6), 0.4 + 0.7 * hash(i, 3, 6), 2.4, i + 40, i % 5 === 0 ? line : ink, 0.01 + 0.035 * hash(i, 4, 6)))
  }
  panels(pen, second, 0.03)
  medallion(pen, { body, ink, second, line }, checkerSets['pul-mermer'].draw, second)
}
const stonePoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  for (let i = 0; i < 9; i++) {
    veil(pen, 0.35 + 0.4 * hash(i, 5, 2), () => vein(pen, -0.6, 0.5 * i - 0.2, 0.35 + 0.5 * hash(i, 3, 2), 1.5, i + 90, i % 3 === 1 ? line : ink, 0.01 + 0.03 * hash(i, 4, 2)))
  }
  contour(pen, 0.075, second, 0.02)
}

/* --- Neon şehir --- */
const neonFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  rule(pen, -0.17, ink, 0.022)
  row(7, (x, i) => {
    segment(pen, x - 0.17, RIM.row, x + 0.17, RIM.row, i % 2 ? line : second, 0.024)
    for (const side of [1, -1]) disc(pen, x + side * 0.215, RIM.row, 0.012, i % 2 ? second : line)
  })
  rule(pen, 0.02, second, 0.014)
  // Dış yanda şehrin ışıkları.
  row(28, (x, i) => {
    const top = 0.42 - 0.2 * hash(i, 1, 12)
    for (let y = 0.42; y > top; y -= 0.045) if (hash(i, Math.round(y * 100), 13) > 0.35) segment(pen, x - 0.025, y, x + 0.025, y, i % 3 ? ink : second, 0.014)
  })
}
const neonFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, ink, 0.035)
  panels(pen, second, 0.02, 0.11)
  beside(side => {
    for (let i = 0; i < 4; i++) {
      const x = WINGS[1] + side * (1.1 + i * 0.32)
      shape(pen, [[x, -0.34 + i * 0.05], [x + side * 0.24, 0], [x, 0.34 - i * 0.05]], { line: i % 2 ? ink : second, width: 0.045 }, false)
    }
  })
  medallion(pen, { body, ink, second, line }, checkerSets['pul-neon'].draw, ink)
}
const neonPoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  contour(pen, 0.085, line, 0.03)
  for (let i = 0; i < 9; i++) {
    const y = 0.42 + i * 0.36
    const w = 0.62 * half(y)
    shape(pen, [[-w, y], [0, y + w * 0.9], [w, y]], { line: i % 2 ? second : ink, width: 0.03 }, false)
  }
}

/* --- Ejder yuvası --- */
/** Kiremit gibi üst üste binen pullar. Her sıra bir öncekinin yarı aralığına oturur. */
function scales(pen: Pen, { x0, x1, y0, y1 }: { x0: number; x1: number; y0: number; y1: number }, r: number, tone: (row: number, index: number) => string, line: string) {
  for (let y = y1, i = 0; y > y0 - r; y -= r * 0.82, i++) {
    for (let x = x0 + (i % 2 ? r : 0), n = 0; x <= x1 + r; x += 2 * r, n++) {
      pen.beginPath()
      pen.moveTo(x - r, y - r * 0.5)
      pen.quadraticCurveTo(x - r * 0.95, y + r * 0.5, x, y + r)
      pen.quadraticCurveTo(x + r * 0.95, y + r * 0.5, x + r, y - r * 0.5)
      pen.closePath()
      paint(pen, { fill: tone(i, n), line, width: r * 0.15 })
    }
  }
}
const scaleFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  scales(pen, { x0: -RIM.half, x1: RIM.half, y0: -RIM.edge, y1: RIM.edge }, RIM.half / 24, (i, n) => (hash(n % 24, i, 21) > 0.8 ? ink : body), second)
  rule(pen, -0.2, line, 0.014)
}
const flame = (pen: Pen, tone: string) => {
  pen.beginPath()
  pen.moveTo(0, 0)
  pen.bezierCurveTo(0.42, -0.02, 0.36, -0.42, 0.14, -0.58)
  pen.bezierCurveTo(0.2, -0.42, 0.1, -0.36, 0.05, -0.42)
  pen.bezierCurveTo(-0.02, -0.62, 0.08, -0.8, -0.02, -1)
  pen.bezierCurveTo(-0.1, -0.7, -0.4, -0.5, -0.36, -0.22)
  pen.bezierCurveTo(-0.32, -0.06, -0.16, 0, 0, 0)
  paint(pen, { fill: tone })
}
const dragonFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, line, 0.034)
  panels(pen, ink, 0.02, 0.09)
  beside(side => {
    for (const [x, y, size, turn] of [[1.02, 0, 0.8, 0], [1.3, 0.3, 0.5, 0.35], [1.3, -0.3, 0.5, -0.35], [1.8, 0, 0.5, 0]] as const) {
      at(pen, WINGS[1] + side * x, y, () => flame(pen, ink), size, side * (Math.PI / 2 + turn))
      at(pen, WINGS[1] + side * (x + size * 0.04), y, () => flame(pen, second), size * 0.5, side * (Math.PI / 2 + turn))
    }
  })
  medallion(pen, { body, ink, second, line }, checkerSets['pul-ejder'].draw, line)
}
const scalePoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  scales(pen, { x0: -0.48, x1: 0.48, y0: 0, y1: TIP }, 0.12, (i, n) => ((i + n) % 5 === 0 ? ink : body), second)
  contour(pen, 0.055, line, 0.02)
}

/* --- Derin uzay --- */
function starfield(pen: Pen, count: number, seed: number, x0: number, y0: number, width: number, depth: number, size: number, tones: readonly string[]) {
  for (let i = 0; i < count; i++) {
    const [x, y, r] = [x0 + width * hash(i, 1, seed), y0 + depth * hash(i, 2, seed), size * (0.25 + 0.75 * hash(i, 3, seed) ** 4)]
    disc(pen, x, y, r, tones[i % tones.length]!)
    if (i % 17 === 0) at(pen, x, y, () => shape(pen, spokes(4, r * 5, r * 0.8), { fill: tones[i % tones.length]! }))
  }
}
const planet = (pen: Pen, inside: string, stripe: string, ring: string) => {
  const orbit = (from: number, to: number) => {
    pen.beginPath()
    pen.ellipse(0, 0, 1.55, 0.42, -0.35, from, to)
    paint(pen, { line: ring, width: 0.13 })
  }
  orbit(Math.PI, TURN)
  disc(pen, 0, 0, 0.9, inside)
  pen.save()
  pen.beginPath()
  pen.arc(0, 0, 0.9, 0, TURN)
  pen.clip()
  pen.rotate(-0.35)
  for (const [y, width] of [[-0.45, 0.14], [-0.05, 0.22], [0.42, 0.12]] as const) segment(pen, -1, y, 1, y, stripe, width)
  pen.restore()
  orbit(0, Math.PI)
}
const spaceFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  starfield(pen, 170, 15, -RIM.half, -RIM.edge, 2 * RIM.half, 2 * RIM.edge, 0.011, [second, line, ink])
  rule(pen, -0.19, ink, 0.012)
  // Takımyıldızlar döşemede yan yana gelir.
  row(5, (x, i) => {
    const dots = Array.from({ length: 5 }, (_, n): [number, number] => [x - 0.24 + n * 0.12, RIM.row + 0.13 * (hash(n, i, 18) - 0.5)])
    shape(pen, dots, { line: ink, width: 0.007 }, false)
    dots.forEach(([dx, dy], n) => disc(pen, dx, dy, n % 2 ? 0.011 : 0.018, line))
  })
}
const spaceFelt: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  // Samanyolu iki kanadı çaprazlama geçer.
  for (let i = 0; i < 60; i++) {
    const t = i / 59
    haze(pen, -7 + 15.4 * t, 2.6 - 5 * t + 2.2 * (hash(i, 1, 31) - 0.5), 0.7 + 1.1 * hash(i, 2, 31), i % 3 ? ink : second, 0.012 + 0.012 * hash(i, 3, 31))
  }
  starfield(pen, 900, 33, -6.7, -5.8, 14.9, 11.6, 0.024, [line, line, second])
  panels(pen, ink, 0.022)
  haze(pen, WINGS[1], 0, 1.25, second, 0.045)
  at(pen, WINGS[1], 0, () => planet(pen, second, ink, line), 0.56)
  beside(side => at(pen, WINGS[1] + side * 1.7, side * -0.28, () => {
    disc(pen, 0, 0, side > 0 ? 0.17 : 0.11, ink)
    pen.beginPath()
    pen.arc(0, 0, side > 0 ? 0.28 : 0.2, 0.4, 3.6)
    paint(pen, { line, width: 0.014 })
  }))
}
const spacePoint: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  for (let i = 0; i < 14; i++) haze(pen, 0.5 * (hash(i, 1, 41) - 0.5), 0.3 + 0.28 * i, 0.32, i % 2 ? ink : second, 0.03)
  starfield(pen, 70, 43, -0.45, 0.1, 0.9, 4.3, 0.016, [line])
  contour(pen, 0.07, line, 0.016)
  at(pen, 0, 0.56, () => planet(pen, ink, second, line), 0.17)
  pen.setLineDash([0.02, 0.09])
  segment(pen, 0, 1.05, 0, 3.6, line, 0.02)
  pen.setLineDash([])
  for (const [y, r] of [[1.35, 0.1], [2.1, 0.075], [2.75, 0.055], [3.3, 0.04]] as const) disc(pen, 0, y, r, ink)
}

export const boardSets: Readonly<Record<BoardSetId, BoardSet>> = {
  'tahta-gul': {
    frame: {
      draw: roseFrame, tones: { body: '#6b2420', ink: '#d98a94', second: '#34100f', line: '#e6b08e' },
      finish: { body: [0.42, 0], ink: SATIN, second: SATIN, line: GOLD }, depth: { body: 0.5, ink: 0.75, second: 0.4, line: 0.7 },
      coat: { clearcoat: 0.5, clearcoatRoughness: 0.25 },
    },
    felt: { woven: true, draw: roseFelt, tones: { body: '#511a2b', ink: '#c4566e', second: '#3f6a4a', line: '#dda184' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.8, 0], line: THREAD } },
    points: [
      { draw: rosePoint, tones: { body: '#b04a5e', ink: '#d3788a', second: '#7a2c40', line: '#e8b9a4' }, finish: all(SATIN) },
      { draw: rosePoint, tones: { body: '#d6b398', ink: '#cf8b88', second: '#a9a07c', line: '#a8604f' }, finish: all(SATIN) },
    ],
    trim: { color: '#e0a084', roughness: 0.3 }, screw: '#5b2c22', accent: '#e6b08e', sweep: '#ffb9a0',
  },
  'tahta-gece': {
    frame: {
      draw: nightFrame, tones: { body: '#101d42', ink: '#7f97cf', second: '#c9d4ee', line: '#e3b75f' },
      finish: { body: GLOSS, ink: SATIN, second: [0.3, 0.5], line: GOLD }, depth: { body: 0.5, ink: 0.5, second: 0.65, line: 0.75 },
      coat: { clearcoat: 1, clearcoatRoughness: 0.08 },
    },
    felt: { woven: true, draw: nightFelt, tones: { body: '#17295c', ink: '#3f62ae', second: '#a9bbe6', line: '#dcb05c' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.7, 0], line: THREAD } },
    points: [
      { draw: nightPoint, tones: { body: '#4a72b6', ink: '#dfe8fa', second: '#dfe8fa', line: '#f0cf84' }, finish: { ...all(SATIN), line: GOLD } },
      { draw: nightPoint, tones: { body: '#afc0de', ink: '#33548f', second: '#33548f', line: '#a77a2c' }, finish: { ...all(SATIN), line: GOLD } },
    ],
    trim: { color: '#dcae55', roughness: 0.3 }, screw: '#4b3315', accent: '#e3b75f', sweep: '#cfdcff',
  },
  'tahta-cini': {
    frame: {
      draw: tileFrame, tones: { body: '#eef1ec', ink: '#cc3b2a', second: '#1f4aa6', line: '#2b8f8e' },
      finish: all(GLOSS), depth: { body: 0.4, ink: 0.65, second: 0.6, line: 0.6 }, coat: { clearcoat: 1, clearcoatRoughness: 0.06 },
    },
    felt: { woven: true, draw: tileFelt, tones: { body: '#17408f', ink: '#d64a36', second: '#eef1ec', line: '#46b3b0' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.8, 0], line: [0.8, 0] } },
    points: [
      { draw: tilePoint, tones: { body: '#c2402d', ink: '#f0ddca', second: '#8c2419', line: '#f6e9da' }, finish: all([0.3, 0]) },
      { draw: tilePoint, tones: { body: '#7cc4c0', ink: '#cc3f2e', second: '#1f4aa6', line: '#1f4aa6' }, finish: all([0.3, 0]) },
    ],
    trim: { color: '#d8b468', roughness: 0.32 }, screw: '#4b3315', accent: '#eef1ec', sweep: '#bfeaff',
  },
  'tahta-sedef': {
    frame: {
      draw: inlayFrame, tones: { body: '#1d1512', ink: '#efe6da', second: '#8a5636', line: '#c9ced6' },
      finish: { body: [0.3, 0], ink: [0.16, 0.05], second: [0.35, 0], line: [0.25, 1] }, depth: { body: 0.5, ink: 0.66, second: 0.6, line: 0.72 },
      coat: { clearcoat: 0.7, clearcoatRoughness: 0.12, iridescence: 0.7, iridescenceIOR: 1.6 },
    },
    felt: { woven: true, draw: inlayFelt, tones: { body: '#14473a', ink: '#e6ddcf', second: '#1c2723', line: '#c3c9d1' }, finish: { body: CLOTH, ink: [0.4, 0], second: [0.9, 0], line: THREAD } },
    points: [
      { draw: inlayPoint, tones: { body: '#8a5131', ink: '#d9c6a8', second: '#5d3119', line: '#cfd3d8' }, finish: { body: SATIN, ink: [0.2, 0], second: SATIN, line: [0.3, 1] } },
      { draw: inlayPoint, tones: { body: '#cdbfa6', ink: '#a98f6d', second: '#f1eadc', line: '#8f959e' }, finish: { body: [0.25, 0], ink: SATIN, second: [0.16, 0], line: [0.3, 1] }, coat: { iridescence: 0.6, iridescenceIOR: 1.6 } },
    ],
    trim: { color: '#cdd2d9', roughness: 0.26 }, screw: '#454a52', accent: '#e6ddcf', sweep: '#e6f0ff',
  },
  'tahta-mermer': {
    frame: {
      draw: stoneFrame, tones: { body: '#efece6', ink: '#8f9297', second: '#c89a45', line: '#cda866' },
      finish: { body: [0.16, 0], ink: [0.2, 0], second: GOLD, line: [0.3, 0.6] }, coat: { clearcoat: 0.9, clearcoatRoughness: 0.06 },
    },
    felt: { woven: false, draw: stoneFelt, tones: { body: '#1f4038', ink: '#4f7a6c', second: '#d2a653', line: '#c9b37c' }, finish: { body: [0.34, 0], ink: [0.36, 0], second: GOLD, line: [0.35, 0.4] } },
    points: [
      { draw: stonePoint, tones: { body: '#8c4a3c', ink: '#b9796a', second: '#e0b665', line: '#5f2a22' }, finish: { ...all([0.28, 0]), second: GOLD } },
      { draw: stonePoint, tones: { body: '#cdbfa8', ink: '#a5988a', second: '#b5832f', line: '#c9a86a' }, finish: { ...all([0.28, 0]), second: GOLD } },
    ],
    trim: { color: '#dcb161', roughness: 0.24 }, screw: '#5a4119', accent: '#e0b665', sweep: '#fff0c8',
  },
  'tahta-neon': {
    frame: {
      draw: neonFrame, tones: { body: '#0b0d18', ink: '#12d8f0', second: '#ff3fa8', line: '#ffe14d' },
      finish: { ...all(GLOSS), body: [0.28, 0.2] }, glow: { ink: '#0fc9e6', second: '#ff2f9c', line: '#e6b800' }, coat: { clearcoat: 0.8, clearcoatRoughness: 0.12 },
    },
    felt: { woven: false, draw: neonFelt, tones: { body: '#0f1233', ink: '#12d8f0', second: '#ff3fa8', line: '#ffe14d' }, finish: { ...all(SATIN), body: [0.85, 0] }, glow: { ink: '#0bb4d0', second: '#e82a8c', line: '#c79a00' } },
    points: [
      { draw: neonPoint, tones: { body: '#a3287a', ink: '#ff7cc8', second: '#5d1a6a', line: '#ff8ad0' }, finish: all(SATIN), glow: { body: '#2a0820', ink: '#d83a94', line: '#e8469e' } },
      { draw: neonPoint, tones: { body: '#4fb9c9', ink: '#e8ffff', second: '#146f8a', line: '#d9ffff' }, finish: all(SATIN), glow: { body: '#08262c', ink: '#3fb8cc', line: '#4fd0e2' } },
    ],
    trim: { color: '#0b2a33', roughness: 0.3, metalness: 0.4, glow: '#12cbe4' }, screw: '#ff3fa8', accent: '#ffe14d', sweep: '#7df3ff',
  },
  'tahta-ejder': {
    frame: {
      draw: scaleFrame, tones: { body: '#241012', ink: '#7a1c18', second: '#0b0506', line: '#e0a03f' },
      finish: { body: [0.3, 0.3], ink: [0.28, 0.3], second: [0.7, 0], line: GOLD }, depth: { body: 0.75, ink: 0.85, second: 0.1, line: 0.8 }, coat: { clearcoat: 0.5, clearcoatRoughness: 0.2 },
    },
    felt: { woven: true, draw: dragonFelt, tones: { body: '#1c0f12', ink: '#c0321f', second: '#f0962e', line: '#d99a3c' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.8, 0], line: THREAD }, glow: { ink: '#3a0a04', second: '#5a2a04' } },
    points: [
      { draw: scalePoint, tones: { body: '#a53022', ink: '#c24a2c', second: '#5e140f', line: '#e8b052' }, finish: { ...all([0.34, 0.1]), line: GOLD }, depth: { body: 0.75, ink: 0.85, second: 0.2, line: 0.9 } },
      { draw: scalePoint, tones: { body: '#d3a85c', ink: '#e3c27e', second: '#8f6426', line: '#7c1d14' }, finish: { ...all([0.36, 0.25]), line: SATIN }, depth: { body: 0.75, ink: 0.85, second: 0.2, line: 0.9 } },
    ],
    trim: { color: '#dc9a38', roughness: 0.3 }, screw: '#4a160f', accent: '#e8b052', sweep: '#ff9a4a',
  },
  'tahta-uzay': {
    frame: {
      draw: spaceFrame, tones: { body: '#1b1842', ink: '#7c6cf0', second: '#ff9fd8', line: '#eef4ff' },
      finish: { ...all(SATIN), body: [0.3, 0.2] }, glow: { ink: '#3d30a8', second: '#8a4a72', line: '#9fb4e0' }, coat: { clearcoat: 0.7, clearcoatRoughness: 0.1, specularColor: '#b9a4ff' },
    },
    felt: { woven: false, draw: spaceFelt, tones: { body: '#0d0c30', ink: '#5b4be0', second: '#d1489c', line: '#eaf2ff' }, finish: { ...all(SATIN), body: [0.9, 0] }, glow: { ink: '#1d1660', second: '#4a1438', line: '#8fa6d8' } },
    points: [
      { draw: spacePoint, tones: { body: '#6a55c4', ink: '#c65fb4', second: '#4233a0', line: '#e4dcff' }, finish: all([0.35, 0.1]), glow: { ink: '#2a0c26', line: '#6a5fb0' } },
      { draw: spacePoint, tones: { body: '#a4c1de', ink: '#5f86c9', second: '#d9e8f6', line: '#40539e' }, finish: all([0.35, 0.1]) },
    ],
    trim: { color: '#a9b6ff', roughness: 0.22 }, screw: '#2a2658', accent: '#d9e2ff', sweep: '#b9a4ff',
  },
}
