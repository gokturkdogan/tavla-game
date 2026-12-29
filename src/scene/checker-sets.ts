import type { MeshPhysicalMaterialParameters } from 'three'
import type { Color as Side } from '@/game'
import type { CheckerSetId } from '@/shop'
import { around, disc, fill, paint, ring, shape, spokes, TURN, type Drawing, type Pen } from './drawn'
import { hash } from './noise'
import type { Trail } from './trail-kit'

/** Gövde, asıl oyma, ikinci renk ve ince çizgi. */
export type Tone = 'body' | 'ink' | 'second' | 'line'
type PerTone<T> = Readonly<Record<Tone, T>>
export type CheckerSet = {
  /** A açık, B koyu taraftır. Set ne olursa olsun iki taraf bir bakışta ayrılır. */
  readonly tones: Readonly<Record<Side, PerTone<string>>>
  /** 0 en derin oyuk, 1 en yüksek kabartma. */
  readonly depth: PerTone<number>
  /** Pürüz ve metallik. */
  readonly surface: PerTone<readonly [number, number]>
  /** Karanlıkta da parlayan tonlar. */
  readonly glow?: Readonly<Record<Side, Partial<PerTone<string>>>>
  readonly coat?: Readonly<Record<Side, MeshPhysicalMaterialParameters>>
  readonly draw: Drawing<Tone>
  /** Pul yer değiştirirken arkasında kalan ışık. */
  readonly trail: Trail
}

// Çizimler pulun üstünü kaplar: 0–0.73 göbek, 0.75–0.84 düz kenar, 0.84–1 omuz ve yan yüz.
const POLISHED = [0.3, 0] as const
const SATIN = [0.5, 0] as const
const GOLD = [0.3, 0.85] as const

function petal(pen: Pen, from: number, to: number, wide: number) {
  pen.beginPath()
  pen.moveTo(0, -from)
  pen.bezierCurveTo(wide, -from - (to - from) * 0.25, wide * 0.9, -to, 0, -to)
  pen.bezierCurveTo(-wide * 0.9, -to, -wide, -from - (to - from) * 0.25, 0, -from)
}

const rose: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  ring(pen, 0.79, 0.035, line)
  around(pen, 5, () => {
    petal(pen, 0.3, 0.71, 0.2)
    paint(pen, { fill: second, line, width: 0.025 })
  }, TURN / 10)
  for (const [count, at, size, turn] of [[5, 0.31, 0.25, 0], [5, 0.2, 0.21, 0.5], [3, 0.1, 0.17, 0.2]] as const) {
    around(pen, count, () => {
      pen.beginPath()
      pen.ellipse(0, -at, size, size * 0.86, 0, 0, TURN)
      paint(pen, { fill: ink, line, width: 0.035 })
    }, turn)
  }
  // Göbekteki kıvrım, gülü uzaktan da ele verir.
  pen.beginPath()
  for (let i = 0; i <= 40; i++) {
    const [angle, r] = [i / 40 * 2.2 * TURN, 0.02 + 0.13 * i / 40]
    pen.lineTo(r * Math.cos(angle), r * Math.sin(angle))
  }
  paint(pen, { line, width: 0.035 })
}

const star: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  ring(pen, 0.79, 0.03, line)
  around(pen, 24, () => disc(pen, 0, -0.9, 0.028, line))
  shape(pen, spokes(8, 0.7, 0.54), { fill: ink, line, width: 0.035 })
  shape(pen, spokes(8, 0.54, 0.3, -Math.PI / 2 + Math.PI / 8), { fill: body, line, width: 0.03 })
  around(pen, 8, () => shape(pen, [[0, -0.3], [0.075, -0.4], [0, -0.52], [-0.075, -0.4]], { fill: second }))
  shape(pen, spokes(8, 0.27, 0.17), { fill: ink, line, width: 0.025 })
  disc(pen, 0, 0, 0.07, line)
}

const tulip: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  ring(pen, 0.79, 0.045, second)
  around(pen, 3, () => {
    for (const side of [1, -1]) {
      pen.beginPath()
      pen.moveTo(0, 0)
      pen.quadraticCurveTo(side * 0.1, -0.42, side * 0.3, -0.62)
      pen.quadraticCurveTo(side * 0.34, -0.26, 0, 0)
      paint(pen, { fill: second })
    }
  }, TURN / 6)
  around(pen, 3, () => {
    pen.beginPath()
    pen.moveTo(0, -0.14)
    pen.bezierCurveTo(0.3, -0.18, 0.27, -0.46, 0.21, -0.68)
    pen.quadraticCurveTo(0.1, -0.6, 0.09, -0.5)
    pen.quadraticCurveTo(0.07, -0.64, 0, -0.73)
    pen.quadraticCurveTo(-0.07, -0.64, -0.09, -0.5)
    pen.quadraticCurveTo(-0.1, -0.6, -0.21, -0.68)
    pen.bezierCurveTo(-0.27, -0.46, -0.3, -0.18, 0, -0.14)
    paint(pen, { fill: ink, line, width: 0.025 })
    disc(pen, 0, -0.34, 0.05, line)
  })
  disc(pen, 0, 0, 0.12, line)
  disc(pen, 0, 0, 0.065, ink)
}

const eye: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  ring(pen, 0.8, 0.04, ink)
  around(pen, 16, () => disc(pen, 0, -0.67, 0.035, second))
  disc(pen, 0, 0, 0.56, ink)
  disc(pen, 0, 0, 0.4, line)
  disc(pen, 0, 0, 0.29, second)
  disc(pen, 0, 0, 0.15, ink)
  disc(pen, -0.07, -0.08, 0.045, line)
}

const marble: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  // Damarlar her açılışta aynı yerdedir, yönü ve kırılması gürültüden gelir.
  for (let vein = 0; vein < 9; vein++) {
    let x = -1.1
    let y = -1.3 + vein * 0.3
    pen.beginPath()
    pen.moveTo(x, y)
    for (let step = 0; x < 1.1; step++) {
      x += 0.1 + 0.1 * hash(vein, step, 5)
      y += 0.02 + 0.26 * (hash(vein, step, 9) - 0.42)
      pen.lineTo(x, y)
    }
    paint(pen, { line: vein % 3 === 1 ? line : ink, width: 0.012 + 0.035 * hash(vein, 1, 3) })
  }
  // Defne çelengi iki yandan yükselir.
  for (const side of [1, -1]) {
    pen.beginPath()
    pen.arc(0, 0, 0.56, Math.PI / 2, Math.PI / 2 - side * 2.6, side > 0)
    paint(pen, { line: second, width: 0.03 })
    for (let i = 0; i < 7; i++) {
      for (const lean of [0.55, -0.55]) {
        pen.save()
        pen.rotate(Math.PI - side * (0.3 + i * 0.36))
        pen.translate(0, -0.56)
        pen.rotate(side * (Math.PI / 2 - lean))
        petal(pen, 0, 0.21, 0.07)
        paint(pen, { fill: second })
        pen.restore()
      }
    }
  }
  shape(pen, spokes(4, 0.24, 0.09), { fill: second })
  ring(pen, 0.79, 0.03, second)
}

/** Ucu içe kıvrılan tel. */
function scroll(pen: Pen, side: number, reach: number, size: number) {
  pen.beginPath()
  pen.moveTo(0, -0.2)
  pen.quadraticCurveTo(side * size * 0.4, -reach + size, side * size, -reach + size * 0.1)
  for (let i = 0; i <= 18; i++) {
    const t = i / 18
    const [angle, r] = [side * (-Math.PI * 1.9 * t) - Math.PI / 2 + side * 0.4, size * 0.62 * (1 - 0.75 * t)]
    pen.lineTo(side * size * 0.75 + r * Math.cos(angle), -reach + size * 0.72 + r * Math.sin(angle))
  }
}

const filigree: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  around(pen, 40, () => shape(pen, [[0, -0.86], [0, -1.05]], { line: ink, width: 0.055 }, false))
  ring(pen, 0.79, 0.05, ink)
  around(pen, 6, () => {
    for (const side of [1, -1]) {
      scroll(pen, side, 0.7, 0.17)
      paint(pen, { line: ink, width: 0.04 })
    }
    disc(pen, 0, -0.62, 0.05, line)
  })
  around(pen, 6, () => {
    petal(pen, 0.1, 0.42, 0.13)
    paint(pen, { fill: second, line: ink, width: 0.035 })
  }, TURN / 12)
  disc(pen, 0, 0, 0.12, line)
  ring(pen, 0.14, 0.035, ink)
}

const neon: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  ring(pen, 0.94, 0.035, ink)
  ring(pen, 0.69, 0.055, ink)
  // Altıgen tabela içinde şimşek.
  const hexagon = (r: number) => Array.from({ length: 6 }, (_, i): [number, number] => [r * Math.cos(TURN * i / 6), r * Math.sin(TURN * i / 6)])
  shape(pen, hexagon(0.56), { line: second, width: 0.055 })
  shape(pen, [[0.1, -0.38], [-0.2, 0.05], [-0.01, 0.05], [-0.1, 0.38], [0.2, -0.07], [0.01, -0.07]], { fill: line, line, width: 0.03 })
  around(pen, 6, () => disc(pen, 0, -0.8, 0.032, second), TURN / 12)
}

const dragon: Drawing<Tone> = (pen, { body, ink, second, line }) => {
  fill(pen, body)
  // Omuzda pul pul zırh.
  around(pen, 28, () => {
    pen.beginPath()
    pen.arc(0, -0.86, 0.085, 0, Math.PI, true)
    paint(pen, { line, width: 0.022 })
  })
  // Kendi çevresinde dolanan gövde kuyruktan başa kalınlaşır.
  const [tail, neck] = [-0.35, 4.75]
  const at = (t: number, out: number): [number, number] => {
    const angle = tail + (neck - tail) * t
    const r = 0.5 + out * (0.02 + 0.135 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2))
    return [r * Math.cos(angle), r * Math.sin(angle)]
  }
  const steps = Array.from({ length: 41 }, (_, i) => i / 40)
  for (let i = 5; i < 40; i += 2.5) {
    const t = i / 40
    shape(pen, [at(t - 0.022, 0.8), at(t + 0.022, 0.8), at(t - 0.02, 1.75)], { fill: second })
  }
  shape(pen, [...steps.map(t => at(t, 1)), ...steps.toReversed().map(t => at(t, -1))], { fill: ink, line, width: 0.02 })
  for (let i = 4; i < 40; i += 2) {
    const t = i / 40
    pen.beginPath()
    pen.moveTo(...at(t, 0.85))
    pen.quadraticCurveTo(...at(t + 0.035, 0), ...at(t, -0.85))
    paint(pen, { line, width: 0.02 })
  }
  // Baş, boynun bittiği yerde kuyruğa doğru bakar.
  pen.save()
  pen.translate(...at(1, 0))
  pen.rotate(neck + Math.PI / 2)
  for (const side of [1, -1]) shape(pen, [[-0.06, side * 0.1], [-0.3, side * 0.24], [0.04, side * 0.17]], { fill: second, line, width: 0.015 })
  shape(pen, [[-0.1, -0.15], [0.1, -0.19], [0.26, -0.1], [0.44, -0.075], [0.47, 0], [0.44, 0.075], [0.26, 0.1], [0.1, 0.19], [-0.1, 0.15]], { fill: ink, line, width: 0.025 })
  for (const side of [1, -1]) {
    disc(pen, 0.13, side * 0.085, 0.04, second)
    disc(pen, 0.4, side * 0.035, 0.015, line)
  }
  pen.restore()
  // Ortadaki alev.
  pen.beginPath()
  pen.moveTo(0, -0.27)
  pen.bezierCurveTo(0.05, -0.12, 0.19, -0.08, 0.15, 0.1)
  pen.bezierCurveTo(0.12, 0.24, -0.12, 0.24, -0.15, 0.1)
  pen.bezierCurveTo(-0.17, 0, -0.08, -0.03, -0.09, -0.13)
  pen.bezierCurveTo(-0.03, -0.1, -0.01, -0.17, 0, -0.27)
  paint(pen, { fill: second })
  disc(pen, 0, 0.09, 0.06, line)
}

const lacquer = { clearcoat: 0.6, clearcoatRoughness: 0.2 }
const bothCoats = (coat: MeshPhysicalMaterialParameters) => ({ A: coat, B: coat })

export const checkerSets: Readonly<Record<CheckerSetId, CheckerSet>> = {
  'pul-gul': {
    tones: {
      A: { body: '#fbf1e2', ink: '#d9516f', second: '#7fae74', line: '#fbe6da' },
      B: { body: '#24101a', ink: '#9c2144', second: '#2f5a3c', line: '#d99aa6' },
    },
    depth: { body: 0.35, ink: 0.8, second: 0.6, line: 0.15 },
    surface: { body: POLISHED, ink: SATIN, second: SATIN, line: SATIN },
    coat: bothCoats({ clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    draw: rose,
    trail: {
      tail: 320, ring: '#ff3f76',
      ribbons: [{ at: 0, width: 0.8, from: '#a01c4a', to: '#2e0616' }, { at: 1, width: 0.16, from: '#ff7aa2', to: '#c2124f' }, { at: -1, width: 0.16, from: '#ff7aa2', to: '#c2124f' }],
      sparks: { shape: 'yaprak', colors: ['#ff5d84', '#ffa9b8', '#e8315f', '#ffd3d8'], count: 18, size: 0.24, life: 850, rise: 0.5, burst: 1.5 },
    },
  },
  'pul-yildiz': {
    tones: {
      A: { body: '#f6ecd6', ink: '#2f8f92', second: '#c08a3c', line: '#c9a259' },
      B: { body: '#111a30', ink: '#1f3f78', second: '#c08a3c', line: '#d9b365' },
    },
    depth: { body: 0.75, ink: 0.35, second: 0.6, line: 1 },
    surface: { body: SATIN, ink: POLISHED, second: GOLD, line: GOLD },
    draw: star,
    trail: {
      tail: 340, ring: '#ffb03a',
      ribbons: [{ at: 0, width: 0.75, from: '#0f6f7a', to: '#04203a' }, { at: 1, width: 0.16, from: '#ffd98a', to: '#e07a1a' }, { at: -1, width: 0.16, from: '#6ff0e6', to: '#0a7a9a' }],
      sparks: { shape: 'yildiz', colors: ['#ffd27a', '#fff4cf', '#6ff0e6'], count: 20, size: 0.26, life: 750, rise: 0.25, burst: 1.8 },
    },
  },
  'pul-lale': {
    tones: {
      A: { body: '#f8f6f0', ink: '#d23a2e', second: '#2a62b8', line: '#f8f6f0' },
      B: { body: '#0d1d45', ink: '#c23a30', second: '#2d8f9a', line: '#dfe9f2' },
    },
    depth: { body: 0.4, ink: 0.75, second: 0.6, line: 0.3 },
    surface: { body: [0.18, 0], ink: [0.22, 0], second: [0.22, 0], line: [0.2, 0] },
    coat: bothCoats({ clearcoat: 0.9, clearcoatRoughness: 0.08 }),
    draw: tulip,
    trail: {
      tail: 320, ring: '#ff4a3a',
      ribbons: [{ at: 0, width: 0.75, from: '#7a1420', to: '#0a1450' }, { at: 1, width: 0.17, from: '#ff6a55', to: '#c20f1a' }, { at: -1, width: 0.17, from: '#6aa8ff', to: '#1440d0' }],
      sparks: { shape: 'yaprak', colors: ['#ff4f3d', '#ff8a72', '#4f8cff', '#f4f8ff'], count: 18, size: 0.23, life: 850, rise: 0.45, burst: 1.6 },
    },
  },
  'pul-nazar': {
    tones: {
      A: { body: '#eef5fa', ink: '#2f6fd0', second: '#8fd0ee', line: '#ffffff' },
      B: { body: '#0b1b4d', ink: '#050b20', second: '#3f9fd8', line: '#e6f1fa' },
    },
    depth: { body: 0.6, ink: 0.35, second: 0.6, line: 0.75 },
    surface: { body: [0.12, 0], ink: [0.12, 0], second: [0.12, 0], line: [0.12, 0] },
    coat: bothCoats({ clearcoat: 1, clearcoatRoughness: 0.05 }),
    draw: eye,
    trail: {
      tail: 340, ring: '#3fa8ff',
      ribbons: [{ at: 0, width: 0.85, from: '#1450c8', to: '#04104a' }, { at: 0, width: 0.24, from: '#e8f8ff', to: '#3fa0ff' }, { at: 1, width: 0.12, from: '#6fd0ff', to: '#1040ff' }, { at: -1, width: 0.12, from: '#6fd0ff', to: '#1040ff' }],
      sparks: { shape: 'isik', colors: ['#6fc8ff', '#e8f8ff', '#2f6fff'], count: 22, size: 0.3, life: 650, rise: 0.3, burst: 1.9 },
    },
  },
  'pul-mermer': {
    tones: {
      A: { body: '#f3f1ed', ink: '#b9b6b4', second: '#b98f45', line: '#d9c39a' },
      B: { body: '#16171a', ink: '#5d6066', second: '#c79d52', line: '#8d7547' },
    },
    depth: { body: 0.6, ink: 0.58, second: 0.1, line: 0.58 },
    surface: { body: [0.22, 0], ink: [0.25, 0], second: GOLD, line: [0.3, 0.2] },
    coat: bothCoats(lacquer),
    draw: marble,
    trail: {
      tail: 300, ring: '#ffc45a',
      ribbons: [{ at: 0, width: 0.7, from: '#6a4a1a', to: '#1c1004' }, { at: 1, width: 0.13, from: '#ffe6a8', to: '#c87a14', jag: 0.12 }, { at: -1, width: 0.13, from: '#ffffff', to: '#c89a4a', jag: 0.12 }],
      sparks: { shape: 'isik', colors: ['#ffd98a', '#ffffff', '#ffb03a'], count: 24, size: 0.22, life: 560, rise: -0.3, burst: 2.4 },
    },
  },
  'pul-telkari': {
    tones: {
      A: { body: '#f0ebe0', ink: '#c7973f', second: '#dcc48e', line: '#2f8f92' },
      B: { body: '#14161a', ink: '#c3c9d2', second: '#4d535e', line: '#a32a3a' },
    },
    depth: { body: 0.1, ink: 0.95, second: 0.4, line: 1 },
    surface: { body: SATIN, ink: [0.24, 1], second: [0.4, 0.8], line: [0.1, 0] },
    draw: filigree,
    trail: {
      tail: 360, ring: '#ffdf9a',
      ribbons: [{ at: 0, width: 0.6, from: '#4a4034', to: '#101420' }, { at: 1, width: 0.1, from: '#ffe2a0', to: '#d08a2a' }, { at: 0, width: 0.1, from: '#ffffff', to: '#8ab0e0' }, { at: -1, width: 0.1, from: '#ffe2a0', to: '#d08a2a' }],
      sparks: { shape: 'yildiz', colors: ['#ffffff', '#ffe2a0', '#cfe0ff'], count: 24, size: 0.2, life: 900, rise: 0.15, burst: 1.5 },
    },
  },
  'pul-neon': {
    tones: {
      A: { body: '#eef3f6', ink: '#00a6cf', second: '#7a4cf0', line: '#00a6cf' },
      B: { body: '#0c0d15', ink: '#ff3da8', second: '#22d3ff', line: '#ff3da8' },
    },
    depth: { body: 0.6, ink: 0.2, second: 0.2, line: 0.2 },
    surface: { body: [0.35, 0], ink: [0.2, 0], second: [0.2, 0], line: [0.2, 0] },
    glow: { A: { ink: '#0092c4', second: '#5b2be0', line: '#0092c4' }, B: { ink: '#ff2d9f', second: '#12c4ff', line: '#ff2d9f' } },
    coat: bothCoats(lacquer),
    draw: neon,
    trail: {
      tail: 400, ring: '#ff3da8',
      ribbons: [
        { at: 1, width: 0.6, from: '#a3125f', to: '#24004e' }, { at: -1, width: 0.6, from: '#0a6f94', to: '#00104e' },
        { at: 1, width: 0.18, from: '#ff5cb8', to: '#7a00ff' }, { at: -1, width: 0.18, from: '#5ce9ff', to: '#0048ff' },
      ],
      sparks: { shape: 'isik', colors: ['#ff3da8', '#22e0ff', '#b46bff'], count: 20, size: 0.32, life: 600, rise: 0.25, burst: 2.2 },
    },
  },
  'pul-ejder': {
    tones: {
      A: { body: '#f7ecd4', ink: '#b8332a', second: '#d99a34', line: '#f0d296' },
      B: { body: '#140f10', ink: '#1f6b4a', second: '#ff8a2a', line: '#d8b04f' },
    },
    depth: { body: 0.15, ink: 0.85, second: 0.75, line: 0.5 },
    surface: { body: SATIN, ink: [0.35, 0.15], second: GOLD, line: GOLD },
    glow: { A: {}, B: { second: '#8a2f04' } },
    draw: dragon,
    trail: {
      tail: 380, ring: '#ff6a1a',
      ribbons: [{ at: 0, width: 1, from: '#ff5a0a', to: '#6a0800' }, { at: 0, width: 0.42, from: '#ffc04a', to: '#ff3a00' }, { at: 1, width: 0.12, from: '#6affb0', to: '#0a7a4a' }, { at: -1, width: 0.12, from: '#6affb0', to: '#0a7a4a' }],
      sparks: { shape: 'isik', colors: ['#ffb02e', '#ff6a14', '#ff3608', '#ffe08a'], count: 34, size: 0.46, life: 620, rise: 1.5, burst: 1.6 },
    },
  },
}
