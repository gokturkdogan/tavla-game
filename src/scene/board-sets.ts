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
const contour = (pen: Pen, inset: number, tone: string, width: number) =>
  shape(pen, [[-0.435 + inset, inset * 0.9], [0.435 - inset, inset * 0.9], [0, TIP - inset * 10.4]], { line: tone, width })
/**
 * Hane pulun zeminidir: düz renk, ince kenar çizgisi ve en çok bir ton üstüne ton süs.
 * Süs uca yakın ve uzundur. Tabanda pulun altında kalır, yuvarlak olursa pul sanılır.
 */
const quietPoint = (motif?: Drawing<Tone>): Drawing<Tone> => (pen, tones) => {
  flood(pen, tones.body)
  motif?.(pen, tones)
  contour(pen, 0.07, tones.line, 0.02)
}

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
  grain(pen, second, 3, 26)
  rule(pen, -0.195, line, 0.012)
  row(2, x => {
    for (const side of [1, -1]) at(pen, x + side * 0.08, RIM.row, () => leaf(pen, 0.15, 0.05, { fill: line }), 1, side > 0 ? 0 : Math.PI)
    at(pen, x, RIM.row, () => bloom(pen, 0.08, ink, line))
  })
}
const roseFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, line, 0.026)
  beside(side => at(pen, WINGS[1] + side * 0.9, 0, () => {
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.bezierCurveTo(side * 0.4, -0.3, side * 0.7, 0.3, side * 1.15, 0)
    paint(pen, { line, width: 0.026 })
    for (const [x, y, turn] of [[0.35, -0.08, -0.9], [0.75, 0.07, 0.9]] as const) {
      at(pen, side * x, y, () => leaf(pen, 0.26, 0.1, { fill: second }), 1, side > 0 ? turn : Math.PI - turn)
    }
  }))
  medallion(pen, { body, ink, second, line }, checkerSets['pul-gul'].draw, line)
}
const rosePoint = quietPoint((pen, { ink }) => {
  segment(pen, 0, 1.75, 0, 3.1, ink, 0.024)
  for (const [y, side] of [[1.95, 1], [2.25, -1], [2.55, 1]] as const) at(pen, 0, y, () => leaf(pen, 0.24, 0.09, { fill: ink }), 1, side > 0 ? 1.05 : Math.PI - 1.05)
})

/* --- Gece mavisi --- */
const crescent = (pen: Pen, r: number, tone: string) => {
  pen.beginPath()
  pen.arc(0, 0, r, 0.7, TURN - 0.7)
  pen.arc(r * 0.42, 0, r * 0.74, TURN - 1.05, 1.05, true)
  paint(pen, { fill: tone })
}
const nightFrame: Drawing<Tone> = (pen, { body, ink, line }) => {
  flood(pen, body)
  rule(pen, -0.19, line, 0.014)
  row(2, (x, i) => at(pen, x, RIM.row, () => (i % 2 ? crescent(pen, 0.065, line) : shape(pen, spokes(8, 0.08, 0.034), { fill: line }))))
  for (let i = 0; i < 18; i++) disc(pen, RIM.half * (hash(i, 1, 5) * 2 - 1), 0.17 + 0.24 * hash(i, 2, 5), 0.004 + 0.005 * hash(i, 3, 5), ink)
}
const nightFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  for (let i = 0; i < 90; i++) disc(pen, -6.7 + 14.9 * hash(i, 1, 8), 11.6 * hash(i, 2, 8) - 5.8, 0.008 + 0.014 * hash(i, 3, 8) ** 3, second)
  panels(pen, line, 0.026)
  beside(side => {
    for (const [x, r, count] of [[1.3, 0.18, 8], [1.85, 0.1, 4]] as const) at(pen, WINGS[1] + side * x, 0, () => shape(pen, spokes(count, r, r * 0.36), { fill: line }))
  })
  medallion(pen, { body, ink, second: line, line }, checkerSets['pul-yildiz'].draw, line)
}
/** Uca doğru uzayan dört kollu yıldız. */
const nightPoint = quietPoint((pen, { ink }) => shape(pen, [[0, 1.8], [0.035, 2.24], [0.15, 2.35], [0.035, 2.46], [0, 3.05], [-0.035, 2.46], [-0.15, 2.35], [-0.035, 2.24]], { fill: ink }))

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
  rule(pen, -0.21, second, 0.04)
  row(2, (x, i) => {
    for (const side of [1, -1]) at(pen, x + side * 0.07, RIM.row, () => leaf(pen, 0.17, 0.05, { fill: line }), 1, side > 0 ? 0 : Math.PI)
    if (i % 2) {
      at(pen, x, RIM.row, () => {
        around(pen, 6, () => { pen.beginPath(); pen.ellipse(0, -0.046, 0.022, 0.032, 0, 0, TURN); paint(pen, { fill: second }) })
        disc(pen, 0, 0, 0.024, ink)
      })
    } else at(pen, x, RIM.row + 0.08, () => tulip(pen, ink, second, 0.05), 0.16)
  })
}
const tileFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, second, 0.03)
  beside(side => at(pen, WINGS[1] + side * 0.95, 0, () => {
    for (const lean of [0.55, -0.55]) at(pen, side * 0.12, 0, () => leaf(pen, 0.5, 0.14, { fill: line }), 1, side > 0 ? lean : Math.PI + lean)
    at(pen, side * 0.3, 0, () => tulip(pen, ink, second, 0.05), 0.5, side * Math.PI / 2)
  }))
  medallion(pen, { body: second, ink, second: body, line: second }, checkerSets['pul-lale'].draw, line)
}
const tilePoint = quietPoint((pen, { ink, second }) => {
  segment(pen, 0, 1.45, 0, 2.2, second, 0.026)
  for (const side of [1, -1]) at(pen, 0, 1.6, () => leaf(pen, 0.38, 0.1, { fill: second }), 1, side > 0 ? 1.15 : Math.PI - 1.15)
  at(pen, 0, 2.15, () => tulip(pen, ink, ink, 0.02), 0.36, Math.PI)
})

/* --- Sedef kakma --- */
const diamond = (pen: Pen, x: number, y: number, w: number, h: number, look: Parameters<typeof shape>[2]) => shape(pen, [[x, y - h], [x + w, y], [x, y + h], [x - w, y]], look)
const inlayFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  grain(pen, second, 9, 20)
  rule(pen, -0.2, line, 0.012)
  row(7, x => diamond(pen, x, RIM.row, 0.07, 0.05, { fill: ink }))
}
const inlayFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, line, 0.028)
  beside(side => {
    for (const [x, r] of [[1.2, 0.24], [1.66, 0.13]] as const) diamond(pen, WINGS[1] + side * x, 0, r * 0.8, r, { fill: ink })
  })
  medallion(pen, { body: second, ink: line, second: ink, line: ink }, checkerSets['pul-telkari'].draw, line)
}
const inlayPoint = quietPoint((pen, { ink, second }) => {
  diamond(pen, 0, 2.35, 0.13, 0.5, { fill: second })
  diamond(pen, 0, 2.35, 0.055, 0.22, { fill: ink })
})

/* --- Beyaz mermer --- */
const stoneFrame: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  // Damar döşemenin iki ucunda kesilmesin diye bir döşeme sağa ve sola da çizilir.
  for (let i = 0; i < 9; i++) {
    for (const shift of [-2, 0, 2]) {
      const [x, y] = [RIM.half * (shift + 2 * hash(i, 1, 4) - 1), RIM.edge * (2 * hash(i, 2, 4) - 1)]
      veil(pen, 0.2 + 0.3 * hash(i, 5, 4), () => vein(pen, x, y, 0.5 + 0.5 * hash(i, 3, 4), 0.9, i, i % 4 === 0 ? line : ink, 0.006 + 0.016 * hash(i, 4, 4)))
    }
  }
  rule(pen, -0.19, second, 0.012)
}
const stoneFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  for (let i = 0; i < 20; i++) {
    veil(pen, 0.15 + 0.3 * hash(i, 5, 6), () => vein(pen, -7 + 15.5 * hash(i, 1, 6), -5.8 + 11.6 * hash(i, 2, 6), 0.4 + 0.7 * hash(i, 3, 6), 2.4, i + 40, i % 5 === 0 ? line : ink, 0.01 + 0.025 * hash(i, 4, 6)))
  }
  panels(pen, second, 0.03)
  medallion(pen, { body, ink, second, line }, checkerSets['pul-mermer'].draw, second)
}
const stonePoint = quietPoint((pen, { ink, second }) => {
  for (let i = 0; i < 4; i++) vein(pen, -0.6, 0.9 * i + 0.1, 0.4 + 0.4 * hash(i, 3, 2), 1.5, i + 90, i % 2 ? second : ink, 0.012 + 0.02 * hash(i, 4, 2))
})

/* --- Neon şehir --- */
const neonFrame: Drawing<Tone> = (pen, { body, ink, second }) => {
  flood(pen, body)
  rule(pen, -0.17, ink, 0.022)
  rule(pen, 0.02, second, 0.012)
}
const neonFelt: Drawing<Tone> = (pen, tones) => {
  const { body, ink, second, line } = tones
  flood(pen, body)
  panels(pen, ink, 0.03)
  beside(side => {
    for (let i = 0; i < 2; i++) {
      const x = WINGS[1] + side * (1.1 + i * 0.32)
      shape(pen, [[x, -0.26 + i * 0.05], [x + side * 0.2, 0], [x, 0.26 - i * 0.05]], { line: i % 2 ? ink : second, width: 0.04 }, false)
    }
  })
  medallion(pen, { body, ink, second, line }, checkerSets['pul-neon'].draw, ink)
}
/** Neon tüpü yalnız kenarda yanar. */
const neonPoint = quietPoint()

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
  scales(pen, { x0: -RIM.half, x1: RIM.half, y0: -RIM.edge, y1: RIM.edge }, RIM.half / 14, (i, n) => (hash(n % 14, i, 21) > 0.8 ? ink : body), second)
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
  panels(pen, line, 0.028)
  beside(side => {
    at(pen, WINGS[1] + side * 1.05, 0, () => flame(pen, ink), 0.75, side * Math.PI / 2)
    at(pen, WINGS[1] + side * 1.08, 0, () => flame(pen, second), 0.38, side * Math.PI / 2)
  })
  medallion(pen, { body, ink, second, line }, checkerSets['pul-ejder'].draw, line)
}
const flamePoint = quietPoint((pen, { ink }) => at(pen, 0, 1.95, () => flame(pen, ink), 0.5, Math.PI))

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
  starfield(pen, 34, 15, -RIM.half, -RIM.edge, 2 * RIM.half, 2 * RIM.edge, 0.011, [second, line, ink])
  rule(pen, -0.19, ink, 0.012)
  // Takımyıldızlar döşemede yan yana gelir.
  row(2, (x, i) => {
    const dots = Array.from({ length: 5 }, (_, n): [number, number] => [x - 0.24 + n * 0.12, RIM.row + 0.13 * (hash(n, i, 18) - 0.5)])
    shape(pen, dots, { line: ink, width: 0.007 }, false)
    dots.forEach(([dx, dy], n) => disc(pen, dx, dy, n % 2 ? 0.011 : 0.018, line))
  })
}
const spaceFelt: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  flood(pen, body)
  // Samanyolu iki kanadı çaprazlama geçer.
  for (let i = 0; i < 40; i++) {
    const t = i / 39
    haze(pen, -7 + 15.4 * t, 2.6 - 5 * t + 2.2 * (hash(i, 1, 31) - 0.5), 0.7 + 1.1 * hash(i, 2, 31), i % 3 ? ink : second, 0.008 + 0.008 * hash(i, 3, 31))
  }
  starfield(pen, 150, 33, -6.7, -5.8, 14.9, 11.6, 0.018, [line, line, second])
  panels(pen, ink, 0.022)
  at(pen, WINGS[1], 0, () => planet(pen, second, ink, line), 0.5)
  disc(pen, WINGS[1] + 1.6, -0.25, 0.12, ink)
}
const spacePoint = quietPoint((pen, { ink, second }) => {
  haze(pen, 0, 0.1, 2.2, second, 0.12)
  for (const [x, y, r] of [[-0.1, 1.7, 0.02], [0.08, 2.15, 0.028], [-0.04, 2.6, 0.02], [0.03, 3.05, 0.016]] as const) disc(pen, x, y, r, ink)
})

export const boardSets: Readonly<Record<BoardSetId, BoardSet>> = {
  'tahta-gul': {
    frame: {
      draw: roseFrame, tones: { body: '#6b2420', ink: '#d98a94', second: '#34100f', line: '#e6b08e' },
      finish: { body: [0.42, 0], ink: SATIN, second: SATIN, line: GOLD }, depth: { body: 0.5, ink: 0.75, second: 0.4, line: 0.7 },
      coat: { clearcoat: 0.5, clearcoatRoughness: 0.25 },
    },
    felt: { woven: true, draw: roseFelt, tones: { body: '#511a2b', ink: '#983f55', second: '#464c3e', line: '#a86e62' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.8, 0], line: THREAD } },
    points: [
      { draw: rosePoint, tones: { body: '#a84457', ink: '#90374b', second: '#943a4d', line: '#c3777b' }, finish: all(SATIN) },
      { draw: rosePoint, tones: { body: '#cba588', ink: '#be8c73', second: '#c19177', line: '#ab7560' }, finish: all(SATIN) },
    ],
    trim: { color: '#e0a084', roughness: 0.3 }, screw: '#5b2c22', accent: '#e6b08e', sweep: '#ffb9a0',
  },
  'tahta-gece': {
    frame: {
      draw: nightFrame, tones: { body: '#101d42', ink: '#7f97cf', second: '#c9d4ee', line: '#e3b75f' },
      finish: { body: GLOSS, ink: SATIN, second: [0.3, 0.5], line: GOLD }, depth: { body: 0.5, ink: 0.5, second: 0.65, line: 0.75 },
      coat: { clearcoat: 1, clearcoatRoughness: 0.08 },
    },
    felt: { woven: true, draw: nightFelt, tones: { body: '#17295c', ink: '#304c8f', second: '#7284b2', line: '#917d5c' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.7, 0], line: THREAD } },
    points: [
      { draw: nightPoint, tones: { body: '#4066a8', ink: '#5678b3', second: '#5376b2', line: '#838e9a' }, finish: all(SATIN) },
      { draw: nightPoint, tones: { body: '#9fb2d4', ink: '#869cc4', second: '#8aa0c7', line: '#6c86b4' }, finish: all(SATIN) },
    ],
    trim: { color: '#dcae55', roughness: 0.3 }, screw: '#4b3315', accent: '#e3b75f', sweep: '#cfdcff',
  },
  'tahta-cini': {
    frame: {
      draw: tileFrame, tones: { body: '#c3cfd2', ink: '#cc3b2a', second: '#1f4aa6', line: '#2b8f8e' },
      finish: all(GLOSS), depth: { body: 0.4, ink: 0.65, second: 0.6, line: 0.6 }, coat: { clearcoat: 1, clearcoatRoughness: 0.06 },
    },
    felt: { woven: true, draw: tileFelt, tones: { body: '#17408f', ink: '#8d4658', second: '#9caec9', line: '#3487a3' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.8, 0], line: [0.8, 0] } },
    points: [
      { draw: tilePoint, tones: { body: '#b33a29', ink: '#bd5644', second: '#9f2f21', line: '#c97463' }, finish: all([0.3, 0]) },
      { draw: tilePoint, tones: { body: '#74bab6', ink: '#62a2b3', second: '#65a6b3', line: '#4f89af' }, finish: all([0.3, 0]) },
    ],
    trim: { color: '#d8b468', roughness: 0.32 }, screw: '#4b3315', accent: '#eef1ec', sweep: '#bfeaff',
  },
  'tahta-sedef': {
    frame: {
      draw: inlayFrame, tones: { body: '#1d1512', ink: '#efe6da', second: '#8a5636', line: '#c9ced6' },
      finish: { body: [0.3, 0], ink: [0.16, 0.05], second: [0.35, 0], line: [0.25, 1] }, depth: { body: 0.5, ink: 0.66, second: 0.6, line: 0.72 },
      coat: { clearcoat: 0.7, clearcoatRoughness: 0.12, iridescence: 0.7, iridescenceIOR: 1.6 },
    },
    felt: { woven: true, draw: inlayFelt, tones: { body: '#14473a', ink: '#96a496', second: '#19332c', line: '#809898' }, finish: { body: CLOTH, ink: [0.4, 0], second: [0.9, 0], line: THREAD } },
    points: [
      { draw: inlayPoint, tones: { body: '#8a5131', ink: '#976545', second: '#794528', line: '#a47d68' }, finish: all(SATIN) },
      { draw: inlayPoint, tones: { body: '#bfb096', ink: '#ad9a7e', second: '#cfc3ac', line: '#94846d' }, finish: { ...all(SATIN), second: [0.2, 0] }, coat: { iridescence: 0.4, iridescenceIOR: 1.6 } },
    ],
    trim: { color: '#cdd2d9', roughness: 0.26 }, screw: '#454a52', accent: '#e6ddcf', sweep: '#e6f0ff',
  },
  'tahta-mermer': {
    frame: {
      draw: stoneFrame, tones: { body: '#cbc4b7', ink: '#8f9297', second: '#c89a45', line: '#cda866' },
      finish: { body: [0.16, 0], ink: [0.2, 0], second: GOLD, line: [0.3, 0.6] }, coat: { clearcoat: 0.9, clearcoatRoughness: 0.06 },
    },
    felt: { woven: false, draw: stoneFelt, tones: { body: '#1f4038', ink: '#3d6458', second: '#8e7f49', line: '#888762' }, finish: { body: [0.34, 0], ink: [0.36, 0], second: GOLD, line: [0.35, 0.4] } },
    points: [
      { draw: stonePoint, tones: { body: '#8c4a3c', ink: '#9c5c4e', second: '#7b3e32', line: '#ad744c' }, finish: all([0.28, 0]) },
      { draw: stonePoint, tones: { body: '#c0b19a', ink: '#a99c88', second: '#b29f82', line: '#a08351' }, finish: all([0.28, 0]) },
    ],
    trim: { color: '#dcb161', roughness: 0.24 }, screw: '#5a4119', accent: '#e0b665', sweep: '#fff0c8',
  },
  'tahta-neon': {
    frame: {
      draw: neonFrame, tones: { body: '#0b0d18', ink: '#12d8f0', second: '#ff3fa8', line: '#ffe14d' },
      finish: { ...all(GLOSS), body: [0.28, 0.2] }, glow: { ink: '#0fc9e6', second: '#ff2f9c', line: '#e6b800' }, coat: { clearcoat: 0.8, clearcoatRoughness: 0.12 },
    },
    felt: { woven: false, draw: neonFelt, tones: { body: '#0f1233', ink: '#118da8', second: '#a42e7c', line: '#a49243' }, finish: { ...all(SATIN), body: [0.85, 0] }, glow: { ink: '#0bb4d0', second: '#e82a8c', line: '#c79a00' } },
    points: [
      { draw: neonPoint, tones: { body: '#a3287a', ink: '#b83b8c', second: '#8a2374', line: '#c957a1' }, finish: all(SATIN), glow: { body: '#2a0820', line: '#b03a7c' } },
      { draw: neonPoint, tones: { body: '#4fb9c9', ink: '#3da3b6', second: '#41a7ba', line: '#b4e7ed' }, finish: all(SATIN), glow: { body: '#08262c', line: '#3a9fb0' } },
    ],
    trim: { color: '#0b2a33', roughness: 0.3, metalness: 0.4, glow: '#12cbe4' }, screw: '#ff3fa8', accent: '#ffe14d', sweep: '#7df3ff',
  },
  'tahta-ejder': {
    frame: {
      draw: scaleFrame, tones: { body: '#2a1214', ink: '#431715', second: '#180a0b', line: '#e0a03f' },
      finish: { body: [0.3, 0.3], ink: [0.28, 0.3], second: [0.7, 0], line: GOLD }, depth: { body: 0.7, ink: 0.74, second: 0.45, line: 0.8 }, coat: { clearcoat: 0.5, clearcoatRoughness: 0.2 },
    },
    felt: { woven: true, draw: dragonFelt, tones: { body: '#1c0f12', ink: '#82251a', second: '#9f6323', line: '#91652c' }, finish: { body: CLOTH, ink: [0.8, 0], second: [0.8, 0], line: THREAD }, glow: { ink: '#3a0a04', second: '#5a2a04' } },
    points: [
      { draw: flamePoint, tones: { body: '#a53022', ink: '#8a251b', second: '#8f271c', line: '#c26538' }, finish: all([0.34, 0.1]) },
      { draw: flamePoint, tones: { body: '#cba056', ink: '#b68b45', second: '#ba8f49', line: '#ad6e3d' }, finish: all([0.36, 0.25]) },
    ],
    trim: { color: '#dc9a38', roughness: 0.3 }, screw: '#4a160f', accent: '#e8b052', sweep: '#ff9a4a',
  },
  'tahta-uzay': {
    frame: {
      draw: spaceFrame, tones: { body: '#1b1842', ink: '#7c6cf0', second: '#ff9fd8', line: '#eef4ff' },
      finish: { ...all(SATIN), body: [0.3, 0.2] }, glow: { ink: '#3d30a8', second: '#8a4a72', line: '#9fb4e0' }, coat: { clearcoat: 0.7, clearcoatRoughness: 0.1, specularColor: '#b9a4ff' },
    },
    felt: { woven: false, draw: spaceFelt, tones: { body: '#0d0c30', ink: '#3d339d', second: '#873173', line: '#969bb0' }, finish: { ...all(SATIN), body: [0.9, 0] }, glow: { ink: '#1d1660', second: '#4a1438', line: '#8fa6d8' } },
    points: [
      { draw: spacePoint, tones: { body: '#6a55c4', ink: '#7c69cd', second: '#995abc', line: '#9282d7' }, finish: all([0.35, 0.1]) },
      { draw: spacePoint, tones: { body: '#98b4d2', ink: '#839dc6', second: '#afc6df', line: '#6e85b9' }, finish: all([0.35, 0.1]) },
    ],
    trim: { color: '#a9b6ff', roughness: 0.22 }, screw: '#2a2658', accent: '#d9e2ff', sweep: '#b9a4ff',
  },
}
