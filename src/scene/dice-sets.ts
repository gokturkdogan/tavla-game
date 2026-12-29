import type { MeshPhysicalMaterialParameters } from 'three'
import type { Color as Side } from '@/game'
import type { DiceSetId } from '@/shop'
import { around, disc, fill, paint, shape, spokes, TURN, type Drawing, type Pen } from './drawn'
import { hash } from './noise'

export type DieTone = 'body' | 'ink' | 'second' | 'edge'
export type PipShape = 'cicek' | 'yildiz' | 'halka' | 'elmas' | 'kare' | 'damla' | 'simsek' | 'parilti'
export type SparkShape = 'isik' | 'yaprak' | 'yildiz' | 'kar'

/** Zarın arkasından çekilen ışık şeridi. `at`: 0 zarın ortası, 1 ve -1 karşılıklı iki köşesi. */
export type Ribbon = { readonly at: -1 | 0 | 1; readonly width: number; readonly from: string; readonly to: string; readonly jag?: number }
export type Trail = {
  /** Şeridin geriye uzandığı süre. */
  readonly tail: number
  readonly ribbons: readonly Ribbon[]
  readonly sparks: {
    readonly shape: SparkShape; readonly colors: readonly string[]; readonly count: number; readonly size: number
    /** Ömür (ms), yükselme hızı ve çarpınca saçılma. */
    readonly life: number; readonly rise: number; readonly burst: number
  }
  /** Keçeye değince açılan halka. */
  readonly ring: string
}
export type DiceSet = {
  /** Altı haneli renkler: bulut çizimi sonlarına saydamlık ekler. */
  readonly tones: Readonly<Record<Side, Readonly<Record<DieTone, string>> & { readonly pip: string }>>
  /** Köşe yuvarlaklığı. */
  readonly corner: number
  readonly pip: PipShape
  readonly finish: MeshPhysicalMaterialParameters
  readonly pipFinish: MeshPhysicalMaterialParameters
  /** Karanlıkta parlayan tonlar. */
  readonly glow?: Readonly<Record<Side, Partial<Record<DieTone | 'pip', string>>>>
  readonly draw: Drawing<DieTone>
  readonly trail: Trail
}

// Çizim zarın her yüzüne aynı serilir. Beneklerin durduğu ±0.72 karesi okunur kalsın diye süs kenara toplanır.
function border(pen: Pen, tone: string, at: number, width: number, round = 0.2) {
  pen.beginPath()
  pen.roundRect(-at, -at, 2 * at, 2 * at, round)
  paint(pen, { line: tone, width })
}

const petals: Drawing<DieTone> = (pen, { body, ink, second, edge }) => {
  fill(pen, body)
  border(pen, edge, 0.93, 0.1)
  around(pen, 4, () => {
    for (const [angle, tone] of [[-0.5, second], [0.5, second], [0, ink]] as const) {
      pen.save()
      pen.translate(0.84, 0.84)
      pen.rotate(-Math.PI / 4 + angle * 1.5)
      pen.beginPath()
      pen.ellipse(0, -0.12, 0.07, 0.14, 0, 0, TURN)
      paint(pen, { fill: tone })
      pen.restore()
    }
  })
}
const nightSky: Drawing<DieTone> = (pen, { body, ink, edge }) => {
  fill(pen, body)
  border(pen, edge, 0.93, 0.09)
  border(pen, ink, 0.8, 0.025, 0.1)
}
const forged: Drawing<DieTone> = (pen, { body, ink, second, edge }) => {
  fill(pen, body)
  // Fırça izi, metalin yönünü verir.
  for (let i = 0; i < 70; i++) shape(pen, [[-1, -1 + i / 35], [1, -1 + i / 35 + 0.02]], { line: hash(i, 0, 3) > 0.5 ? second : body, width: 0.012 }, false)
  border(pen, edge, 0.94, 0.1, 0.1)
  border(pen, ink, 0.83, 0.02, 0.08)
  around(pen, 4, () => disc(pen, 0.88, 0.88, 0.05, ink))
}
const frost: Drawing<DieTone> = (pen, { body, ink, second, edge }) => {
  fill(pen, body)
  for (let i = 0; i < 11; i++) {
    let [x, y] = [hash(i, 1, 7) * 2 - 1, hash(i, 2, 7) * 2 - 1]
    const heading = hash(i, 3, 7) * TURN
    pen.beginPath()
    pen.moveTo(x, y)
    for (let step = 0; step < 4; step++) {
      const angle = heading + (hash(i, step, 13) - 0.5) * 1.6
      x += 0.24 * Math.cos(angle)
      y += 0.24 * Math.sin(angle)
      pen.lineTo(x, y)
    }
    paint(pen, { line: i % 2 === 0 ? ink : second, width: 0.012 + 0.018 * hash(i, 4, 7) })
  }
  border(pen, edge, 0.95, 0.13, 0.16)
}
const tubes: Drawing<DieTone> = (pen, { body, ink, second }) => {
  fill(pen, body)
  border(pen, ink, 0.86, 0.055, 0.22)
  around(pen, 4, () => shape(pen, [[-0.3, -0.97], [0.3, -0.97]], { line: second, width: 0.05 }, false))
}
const lava: Drawing<DieTone> = (pen, { body, ink, second }) => {
  fill(pen, body)
  // Alttan yükselen diller, dört kenardan ortaya incelir.
  around(pen, 4, () => {
    for (const [size, tone] of [[1, ink], [0.55, second]] as const) {
      pen.beginPath()
      pen.moveTo(-1, 1.05)
      for (let i = 0; i < 8; i++) {
        const tip = 1 - size * (0.12 + 0.2 * hash(i, 0, 21))
        pen.quadraticCurveTo(-1 + i / 4 + 0.03, 0.98, -1 + (i + 0.55) / 4, tip)
        pen.quadraticCurveTo(-1 + (i + 0.8) / 4, 0.98, -1 + (i + 1) / 4, 1.02)
      }
      pen.lineTo(1, 1.05)
      paint(pen, { fill: tone })
    }
  })
}
const storm: Drawing<DieTone> = (pen, { body, ink, second, edge }) => {
  fill(pen, body)
  border(pen, edge, 0.95, 0.08, 0.14)
  around(pen, 4, i => {
    pen.beginPath()
    pen.moveTo(-0.9, -0.84)
    for (let step = 1; step <= 9; step++) pen.lineTo(-0.9 + step * 0.2, -0.84 + (step % 2 === 0 ? 0.05 : -0.06) * (0.5 + hash(i, step, 17)))
    paint(pen, { line: i % 2 === 0 ? ink : second, width: 0.03 })
  })
}
const nebula: Drawing<DieTone> = (pen, { body, ink, second, edge }) => {
  fill(pen, body)
  for (const [x, y, r, tone] of [[-0.7, -0.6, 0.95, ink], [0.75, 0.55, 1, second], [0.6, -0.85, 0.7, second], [-0.8, 0.85, 0.7, ink]] as const) {
    const cloud = pen.createRadialGradient(x, y, 0, x, y, r)
    cloud.addColorStop(0, tone)
    cloud.addColorStop(1, `${tone}00`)
    pen.fillStyle = cloud
    pen.fillRect(-1, -1, 2, 2)
  }
  for (let i = 0; i < 46; i++) disc(pen, hash(i, 0, 29) * 2 - 1, hash(i, 1, 29) * 2 - 1, 0.008 + 0.018 * hash(i, 2, 29) ** 3, edge)
  shape(pen, spokes(4, 0.1, 0.02).map(([x, y]) => [x + 0.84, y - 0.84] as const), { fill: edge })
}

const glossy: MeshPhysicalMaterialParameters = { roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15 }
const golden: MeshPhysicalMaterialParameters = { roughness: 0.28, metalness: 0.85 }

export const diceSets: Readonly<Record<DiceSetId, DiceSet>> = {
  'zar-gul': {
    tones: {
      A: { body: '#fdeae6', ink: '#d9516f', second: '#7fae74', edge: '#f3b9bd', pip: '#a81f45' },
      B: { body: '#3a0c20', ink: '#d9516f', second: '#3f7a4d', edge: '#7a1f3e', pip: '#ffc2cb' },
    },
    corner: 0.14, pip: 'cicek', finish: glossy, pipFinish: { roughness: 0.4 }, draw: petals,
    trail: {
      tail: 300, ring: '#ff3f66',
      ribbons: [{ at: 0, width: 0.5, from: '#c22a55', to: '#3a0a1c' }],
      sparks: { shape: 'yaprak', colors: ['#ff5d84', '#ffa9b8', '#e8315f', '#ffd3d8'], count: 60, size: 0.25, life: 950, rise: 0.5, burst: 1.5 },
    },
  },
  'zar-yildiz': {
    tones: {
      A: { body: '#f8f0dc', ink: '#c99a45', second: '#c99a45', edge: '#d8b062', pip: '#8a5a10' },
      B: { body: '#121c40', ink: '#6d83c9', second: '#6d83c9', edge: '#c99a45', pip: '#ffd873' },
    },
    corner: 0.1, pip: 'yildiz', finish: glossy, pipFinish: golden, draw: nightSky,
    trail: {
      tail: 340, ring: '#ff9a26',
      ribbons: [{ at: 0, width: 0.44, from: '#d9781a', to: '#5c2400' }, { at: 0, width: 0.14, from: '#fff0c0', to: '#e08a1a' }],
      sparks: { shape: 'yildiz', colors: ['#ffd27a', '#fff4cf', '#ffa62e'], count: 56, size: 0.26, life: 800, rise: 0.25, burst: 1.9 },
    },
  },
  'zar-pirinc': {
    tones: {
      A: { body: '#f0d59a', ink: '#8a6326', second: '#e2c17c', edge: '#fbe7b8', pip: '#2b1a08' },
      B: { body: '#4a3520', ink: '#c99a45', second: '#3c2a18', edge: '#a87a35', pip: '#ffdf9c' },
    },
    corner: 0.06, pip: 'halka', finish: { roughness: 0.3, metalness: 0.8 }, pipFinish: { roughness: 0.4, metalness: 0.3 }, draw: forged,
    trail: {
      tail: 260, ring: '#ff8a1f',
      ribbons: [{ at: 1, width: 0.14, from: '#ffc26a', to: '#b03c00' }, { at: -1, width: 0.14, from: '#ffc26a', to: '#b03c00' }],
      sparks: { shape: 'isik', colors: ['#ffbe5c', '#ff7a1a', '#ffe9b0'], count: 72, size: 0.26, life: 520, rise: -0.6, burst: 3 },
    },
  },
  'zar-buz': {
    tones: {
      A: { body: '#dcf2fb', ink: '#ffffff', second: '#a5d8ee', edge: '#ffffff', pip: '#0b5c86' },
      B: { body: '#0c3a58', ink: '#2f86b0', second: '#165578', edge: '#7cc8e6', pip: '#e8fbff' },
    },
    corner: 0.08, pip: 'elmas', finish: { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.4 }, pipFinish: { roughness: 0.2 }, draw: frost,
    trail: {
      tail: 360, ring: '#7fdcff',
      ribbons: [{ at: 0, width: 0.52, from: '#5cc6f0', to: '#0a2e66' }, { at: 1, width: 0.1, from: '#e8fbff', to: '#3a9fd8' }],
      sparks: { shape: 'kar', colors: ['#e8fbff', '#9fe2ff', '#ffffff'], count: 58, size: 0.24, life: 1000, rise: 0.1, burst: 1.7 },
    },
  },
  'zar-neon': {
    tones: {
      A: { body: '#eef3f7', ink: '#00a6cf', second: '#8a4cf0', edge: '#eef3f7', pip: '#0077a8' },
      B: { body: '#0b0c14', ink: '#ff3da8', second: '#22d3ff', edge: '#0b0c14', pip: '#5ce4ff' },
    },
    corner: 0.12, pip: 'kare', finish: glossy, pipFinish: { roughness: 0.2 }, draw: tubes,
    glow: { A: { ink: '#0092c4', second: '#5b2be0', pip: '#003d5c' }, B: { ink: '#ff2d9f', second: '#12c4ff', pip: '#12c4ff' } },
    trail: {
      tail: 420, ring: '#ff3da8',
      ribbons: [
        { at: 1, width: 0.5, from: '#a3125f', to: '#24004e' }, { at: -1, width: 0.5, from: '#0a6f94', to: '#00104e' },
        { at: 1, width: 0.15, from: '#ff5cb8', to: '#7a00ff' }, { at: -1, width: 0.15, from: '#5ce9ff', to: '#0048ff' },
      ],
      sparks: { shape: 'isik', colors: ['#ff3da8', '#22e0ff', '#b46bff'], count: 40, size: 0.3, life: 600, rise: 0.2, burst: 2.2 },
    },
  },
  'zar-alev': {
    tones: {
      A: { body: '#fff0d6', ink: '#f0862a', second: '#d93a12', edge: '#fff0d6', pip: '#a5230a' },
      B: { body: '#1c0d0a', ink: '#e04a12', second: '#ffb02e', edge: '#1c0d0a', pip: '#ffc04d' },
    },
    corner: 0.1, pip: 'damla', finish: { roughness: 0.4, clearcoat: 0.35 }, pipFinish: { roughness: 0.35 }, draw: lava,
    glow: { A: { ink: '#5c2000', second: '#5c1000' }, B: { ink: '#c23a08', second: '#e88a14', pip: '#c86a10' } },
    trail: {
      tail: 380, ring: '#ff5a0a',
      ribbons: [{ at: 0, width: 0.8, from: '#ff5a0a', to: '#7a0800' }, { at: 0, width: 0.36, from: '#ffc04a', to: '#ff3a00' }],
      sparks: { shape: 'isik', colors: ['#ffb02e', '#ff6a14', '#ff3608', '#ffe08a'], count: 110, size: 0.52, life: 620, rise: 1.7, burst: 1.8 },
    },
  },
  'zar-simsek': {
    tones: {
      A: { body: '#e9eefb', ink: '#3c6cf0', second: '#8a5cf5', edge: '#b9c6ee', pip: '#2340b8' },
      B: { body: '#10122a', ink: '#7aa8ff', second: '#b48cff', edge: '#2c3470', pip: '#dfeaff' },
    },
    corner: 0.09, pip: 'simsek', finish: glossy, pipFinish: { roughness: 0.25 }, draw: storm,
    glow: { A: { ink: '#1c3cb0', second: '#4a24b0' }, B: { ink: '#5c8cff', second: '#8a5cff', pip: '#7a9cff' } },
    trail: {
      tail: 300, ring: '#6a8cff',
      ribbons: [
        { at: 0, width: 0.12, from: '#ffffff', to: '#5c7cff', jag: 0.3 }, { at: 1, width: 0.1, from: '#c9b9ff', to: '#7a3cff', jag: 0.24 }, { at: -1, width: 0.1, from: '#b9ccff', to: '#3c5cff', jag: 0.24 },
        { at: 0, width: 0.7, from: '#1c2c8a', to: '#0a0a3a' },
      ],
      sparks: { shape: 'isik', colors: ['#dfeaff', '#7aa8ff', '#b48cff'], count: 60, size: 0.26, life: 380, rise: 0, burst: 3.6 },
    },
  },
  'zar-galaksi': {
    tones: {
      A: { body: '#ece4fa', ink: '#f7b6dc', second: '#a9c4fb', edge: '#ffffff', pip: '#4a1f9c' },
      B: { body: '#120a30', ink: '#7a1fa0', second: '#1f4fc0', edge: '#ffffff', pip: '#ffe9b8' },
    },
    corner: 0.16, pip: 'parilti', finish: { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.5 }, pipFinish: { roughness: 0.25 }, draw: nebula,
    glow: { A: {}, B: { ink: '#3a0a58', second: '#0a2468', edge: '#8a8ab0', pip: '#a88a50' } },
    trail: {
      tail: 460, ring: '#a05cff',
      ribbons: [
        { at: 0, width: 0.8, from: '#6a24d9', to: '#0a1a7a' }, { at: 1, width: 0.13, from: '#ff7ad9', to: '#5c1cff' }, { at: -1, width: 0.13, from: '#7ae0ff', to: '#1c3cff' },
      ],
      sparks: { shape: 'yildiz', colors: ['#ffffff', '#ffd9f5', '#a9d4ff', '#ffe9b8'], count: 76, size: 0.22, life: 1100, rise: 0.15, burst: 1.6 },
    },
  },
}
