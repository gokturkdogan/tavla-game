import {
  CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, LatheGeometry,
  type BufferGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { GainKind } from '@/play/rewards'
import { MeshBuilder, type Point } from './mesh-builder'

// Kazanınca masadan yükselen rakam ve simgeler. Rakamlar balon harf gibi borudan kıvrılır, yazı tipi dosyası gerekmez.
// Hepsi +z yönüne bakar, sahne onları kameraya çevirir. Rakam boyu bir birimdir.

type Stroke = { readonly points: readonly (readonly [number, number])[]; readonly closed?: boolean }
const line = (...points: [number, number][]): Stroke => ({ points })
const loop = (...points: [number, number][]): Stroke => ({ points, closed: true })
const six: Stroke = line([0.5, 0.95], [0.22, 0.78], [0.05, 0.42], [0.1, 0.1], [0.32, 0], [0.55, 0.14], [0.54, 0.42], [0.32, 0.55], [0.1, 0.42])

const glyphs: Readonly<Record<string, { width: number; strokes: readonly Stroke[] }>> = {
  '+': { width: 0.56, strokes: [line([0.02, 0.48], [0.54, 0.48]), line([0.28, 0.22], [0.28, 0.74])] },
  0: { width: 0.62, strokes: [loop([0.31, 1], [0.05, 0.76], [0.05, 0.24], [0.31, 0], [0.57, 0.24], [0.57, 0.76])] },
  1: { width: 0.4, strokes: [line([0.04, 0.76], [0.28, 1]), line([0.28, 1], [0.28, 0])] },
  2: { width: 0.6, strokes: [line([0.05, 0.74], [0.12, 0.93], [0.31, 1], [0.52, 0.89], [0.53, 0.66], [0.33, 0.36], [0.04, 0]), line([0.04, 0], [0.58, 0])] },
  3: { width: 0.6, strokes: [line([0.05, 0.85], [0.29, 1], [0.52, 0.84], [0.48, 0.61], [0.25, 0.53]), line([0.25, 0.53], [0.52, 0.45], [0.56, 0.18], [0.3, 0], [0.03, 0.14])] },
  4: { width: 0.62, strokes: [line([0.43, 1], [0.03, 0.3]), line([0.03, 0.3], [0.61, 0.3]), line([0.43, 1], [0.43, 0])] },
  5: { width: 0.6, strokes: [line([0.52, 1], [0.13, 1]), line([0.13, 1], [0.08, 0.56]), line([0.08, 0.56], [0.32, 0.64], [0.56, 0.44], [0.54, 0.15], [0.29, 0], [0.03, 0.12])] },
  6: { width: 0.6, strokes: [six] },
  7: { width: 0.6, strokes: [line([0.03, 1], [0.58, 1]), line([0.58, 1], [0.22, 0])] },
  8: { width: 0.62, strokes: [loop([0.31, 1], [0.1, 0.9], [0.1, 0.65], [0.31, 0.55], [0.52, 0.65], [0.52, 0.9]), loop([0.31, 0.55], [0.06, 0.42], [0.05, 0.13], [0.31, 0], [0.57, 0.13], [0.56, 0.42])] },
  9: { width: 0.6, strokes: [{ points: six.points.map(([x, y]) => [0.6 - x, 1 - y] as const) }] },
}
const TUBE = 0.095
/** Koyu alt gövdenin payı. Rakam açık pulun üstünde de okunur. */
const EDGE = 0.06
const SPACE = 0.17
/** Simgenin kapladığı genişlik ve rakamla arası. */
const ICON = { size: 1.05, gap: 0.24 }

const tint = (color: string) => new Color(color).toArray() as [number, number, number]
const INK = tint('#1a0f06')
const at = (x: number, y: number, z = 0, turn: Point = [0, 0, 0], size: number | Point = 1) => new Matrix4().compose(
  new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...turn)), typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size),
)

function write(builder: MeshBuilder, text: string, left: number, color: Point) {
  let x = left
  for (const letter of text) {
    const glyph = glyphs[letter]
    if (!glyph) continue
    for (const { points, closed = false } of glyph.strokes) {
      for (const [radius, z, paint] of [[TUBE + EDGE, -0.1, INK], [TUBE, 0, color]] as const) {
        const spots = points.map(([px, py]) => new Vector3(x + px, py - 0.5, z))
        const steps = points.length === 2 ? 1 : closed ? 32 : 26
        builder.add(new TubeGeometry(new CatmullRomCurve3(spots, closed), steps, radius, 10, closed), new Matrix4(), paint)
        if (!closed) for (const end of [spots[0]!, spots.at(-1)!]) builder.add(new SphereGeometry(radius, 10, 8), new Matrix4().setPosition(end), paint)
      }
    }
    x += glyph.width + SPACE
  }
  return x - SPACE
}
const widthOf = (text: string) => [...text].reduce((sum, letter) => sum + (glyphs[letter]?.width ?? 0) + SPACE, -SPACE)

/** Beş köşeli yıldız veya kıvılcım. */
function star(spikes: number, outer: number, inner: number, depth: number): BufferGeometry {
  const shape = new Shape(Array.from({ length: spikes * 2 }, (_, i) => {
    const angle = Math.PI / 2 + i * Math.PI / spikes
    const r = i % 2 ? inner : outer
    return new Vector2(r * Math.cos(angle), r * Math.sin(angle))
  }))
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 }).translate(0, 0, -depth / 2)
}

/** Kabartma yıldızlı altın para. Yüzü +z yönündedir. */
function coin(builder: MeshBuilder, place = new Matrix4()) {
  const gold = tint('#ffc64a')
  const face = new LatheGeometry([[0, -0.05], [0.36, -0.05], [0.38, -0.08], [0.47, -0.08], [0.5, -0.05], [0.5, 0.05], [0.47, 0.08], [0.38, 0.08], [0.36, 0.05], [0, 0.05]].map(([r, y]) => new Vector2(r, y)), 28)
  builder.add(face.rotateX(Math.PI / 2), place, gold)
  for (const turn of [0, Math.PI]) builder.add(star(5, 0.22, 0.095, 0.02), place.clone().multiply(at(0, 0, turn ? -0.05 : 0.05, [0, turn, 0], [1, 1, 0.5])), tint('#ffe9a8'))
}

export function coinGeometry(): BufferGeometry {
  const builder = new MeshBuilder()
  coin(builder)
  return builder.build()
}

type Icon = GainKind | 'altin'
/** Kazancın nedeni bir bakışta seçilsin diye her işin kendi simgesi vardır. `pearl` oyuncunun pul rengidir. */
const icons: Record<Icon, (builder: MeshBuilder, x: number, pearl: string) => void> = {
  cift(builder, x) {
    for (const [dx, dy, turn] of [[-0.24, 0.16, 0.25], [0.22, -0.17, -0.3]] as const) {
      const place = at(x + dx, dy, 0, [0.35, turn * 1.6, turn])
      builder.add(new RoundedBoxGeometry(0.5, 0.5, 0.5, 3, 0.08), place, tint('#f3e7cf'))
      for (const [px, py] of [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]] as const) {
        builder.add(new CylinderGeometry(0.05, 0.05, 0.02, 10).rotateX(Math.PI / 2).translate(px * 0.13, py * 0.13, 0.25), place, tint('#b3202a'))
      }
    }
  },
  // Kemerli, çift kanatlı kapı.
  kapi(builder, x, pearl) {
    const [half, spring] = [0.34, 0.14]
    const leaf = new Shape()
    leaf.moveTo(-half, -0.5).lineTo(half, -0.5).lineTo(half, spring).absarc(0, spring, half, 0, Math.PI, false).lineTo(-half, -0.5)
    builder.add(new ExtrudeGeometry(leaf, { depth: 0.1, bevelEnabled: false, curveSegments: 14 }), at(x, 0, -0.05), tint('#a4552a'))
    const arch = Array.from({ length: 13 }, (_, i) => new Vector3(half * Math.cos(i / 12 * Math.PI), spring + half * Math.sin(i / 12 * Math.PI), 0))
    const frame = new CatmullRomCurve3([new Vector3(half, -0.5, 0), new Vector3(half, -0.2, 0), ...arch, new Vector3(-half, -0.2, 0), new Vector3(-half, -0.5, 0)])
    builder.add(new TubeGeometry(frame, 48, 0.085, 10), at(x, 0), tint(pearl))
    builder.add(new RoundedBoxGeometry(0.96, 0.12, 0.3, 2, 0.03), at(x, -0.5), tint('#d9a441'))
    builder.add(new RoundedBoxGeometry(0.035, 0.9, 0.04, 1, 0.01), at(x, -0.04, 0.05), INK)
    for (const side of [-1, 1]) builder.add(new SphereGeometry(0.055, 10, 8), at(x + side * 0.09, -0.1, 0.09), tint('#ffc64a'))
  },
  kirma(builder, x) {
    builder.add(star(9, 0.52, 0.3, 0.08), at(x, 0, -0.06), tint('#ff6a2b'))
    builder.add(star(9, 0.34, 0.19, 0.08), at(x, 0, 0.06, [0, 0, 0.35]), tint('#ffd257'))
  },
  ilkPul(builder, x, pearl) {
    icons.pul(builder, x, pearl)
    builder.add(star(5, 0.24, 0.11, 0.05), at(x, 0, 0.2), tint('#ffc64a'))
  },
  pul(builder, x, pearl) {
    const place = at(x, 0, 0, [0.25, -0.35, 0])
    builder.add(new CylinderGeometry(0.46, 0.46, 0.2, 32).rotateX(Math.PI / 2), place, tint(pearl))
    builder.add(new TorusGeometry(0.3, 0.035, 8, 32).translate(0, 0, 0.1), place, tint('#c99a45'))
    builder.add(new TorusGeometry(0.44, 0.03, 8, 32).translate(0, 0, 0.09), place, tint('#c99a45'))
  },
  galibiyet(builder, x) {
    const gold = tint('#ffc64a')
    const cup = [[0, -0.5], [0.26, -0.5], [0.27, -0.42], [0.1, -0.36], [0.07, -0.18], [0.16, -0.1], [0.32, 0.1], [0.36, 0.42], [0.39, 0.45], [0.36, 0.48], [0.32, 0.44], [0, 0.3]]
    builder.add(new LatheGeometry(cup.map(([r, y]) => new Vector2(r, y)), 28), at(x, 0), gold)
    for (const side of [-1, 1]) builder.add(new TorusGeometry(0.17, 0.045, 8, 18, Math.PI * 1.15), at(x + side * 0.34, 0.2, 0, [0, 0, side === 1 ? -Math.PI * 0.6 : Math.PI * 0.45]), gold)
    builder.add(star(5, 0.17, 0.075, 0.03), at(x, 0.2, 0.36), tint('#fff2c4'))
  },
  altin(builder, x) {
    coin(builder, at(x, 0, 0, [0, -0.35, 0]))
  },
}

/** Simge ve yanında `+N`. Ortası sıfırdır. */
export function labelGeometry(icon: Icon, amount: number, color: string, pearl: string): BufferGeometry {
  const builder = new MeshBuilder()
  const text = `+${amount}`
  const width = ICON.size + ICON.gap + widthOf(text)
  icons[icon](builder, -width / 2 + ICON.size / 2, pearl)
  write(builder, text, -width / 2 + ICON.size + ICON.gap, tint(color))
  return builder.build()
}
