import { CylinderGeometry, Matrix4, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { slotAxis, TABLE } from './layout'
import { MeshBuilder } from './mesh-builder'

const { wingStart, wingEnd, halfDepth, trayStart, trayEnd, rim, rimTop, bottom, inlay, pointLength } = TABLE

type Rect = { x0: number; x1: number; z0: number; z1: number }
type Widths = { left: number; right: number; near: number; far: number }
/** Çerçeve kesiti: `out` iç kenardan dışa uzaklık, `no` ve `ny` normalin dışa ve yukarı bileşeni. */
type Profile = (width: number) => { out: number; y: number; no: number; ny: number }[]

/** Damar parçanın uzunluğu boyunca akar. Bir döşeme 7 birim boy, 2 birim en eder. */
const GRAIN = { along: 7, across: 2 }

/**
 * Özel tahtaların çizim alanları, dünya birimiyle. Çerçevenin çizimi `along` boyunda döşenir, ortası kenarın ortası ve üst yüzün ortasıdır,
 * aşağısı masanın dışıdır. Keçenin çizimi bütün tahtaya bir kez, hanenin çizimi tabandan uca serilir.
 */
export const PLAN = {
  rim: { along: 3.5, across: 0.875 },
  felt: { x0: -wingEnd, z0: -halfDepth, width: wingEnd + trayEnd, depth: 2 * halfDepth },
  point: { width: 1, length: pointLength },
} as const

/** Üst köşeleri yuvarlatılmış, içi keçeye dışı zemine inen ahşap kesit. */
const rimProfile: Profile = width => {
  const radius = Math.min(0.09, width / 3)
  const arc = (from: number, center: number) => Array.from({ length: 6 }, (_, i) => {
    const angle = from - i * Math.PI / 10
    return { out: center + radius * Math.cos(angle), y: rimTop - radius + radius * Math.sin(angle), no: Math.cos(angle), ny: Math.sin(angle) }
  })
  return [
    { out: 0, y: 0, no: -1, ny: 0 },
    ...arc(Math.PI, radius),
    ...arc(Math.PI / 2, width - radius),
    { out: width, y: bottom + 0.05, no: 1, ny: 0 },
    { out: width - 0.05, y: bottom, no: 0.7, ny: -0.7 },
  ]
}

/** Çerçevenin dış üçte birine kakılmış ince pirinç çıta. */
const stripProfile: Profile = width => {
  const [low, high, y] = [width * 0.66, width * 0.66 + 0.05, rimTop + 0.008]
  return [
    { out: low, y: rimTop - 0.01, no: -0.7, ny: 0.7 }, { out: low + 0.01, y, no: 0, ny: 1 },
    { out: high - 0.01, y, no: 0, ny: 1 }, { out: high, y: rimTop - 0.01, no: 0.7, ny: 0.7 },
  ]
}

/** Kesiti dikdörtgenin çevresinde gönye köşelerle dolaştırır. Genişliği 0 olan kenar atlanır. */
function sweep(builder: MeshBuilder, rect: Rect, widths: Widths, profile: Profile, seed: number) {
  // `t` kesitin genişlik içindeki oranıdır. İki komşu kenar aynı oranda açıldığı için gönyede buluşur.
  const x = (t: number, end: 0 | 1) => (end ? rect.x1 + t * widths.right : rect.x0 - t * widths.left)
  const z = (t: number, end: 0 | 1) => (end ? rect.z1 + t * widths.near : rect.z0 - t * widths.far)
  const sides = [
    { width: widths.near, shift: 0.13, at: (t: number, end: 0 | 1) => ({ x: x(t, end), z: z(t, 1) }), axis: 'z', sign: 1 },
    { width: widths.far, shift: 0.47, at: (t: number, end: 0 | 1) => ({ x: x(t, end), z: z(t, 0) }), axis: 'z', sign: -1 },
    { width: widths.right, shift: 0.71, at: (t: number, end: 0 | 1) => ({ x: x(t, 1), z: z(t, end) }), axis: 'x', sign: 1 },
    { width: widths.left, shift: 0.89, at: (t: number, end: 0 | 1) => ({ x: x(t, 0), z: z(t, end) }), axis: 'x', sign: -1 },
  ] as const
  for (const { width, shift, at, axis, sign } of sides) {
    if (width === 0) continue
    const points = profile(width)
    /** Kesit boyunca ölçülen uzaklıkta üst yüzün ortası, özel çizim oraya ortalanır. */
    const crest = points.slice(1).reduce((sum, to, i) => {
      const from = points[i]!
      return from.out >= width / 2 ? sum : sum + Math.hypot(Math.min(to.out, width / 2) - from.out, to.y - from.y)
    }, 0)
    const middle = axis === 'z' ? (rect.x0 + rect.x1) / 2 : (rect.z0 + rect.z1) / 2
    let arc = 0
    points.slice(1).forEach((to, i) => {
      const from = points[i]!
      const next = arc + Math.hypot(to.out - from.out, to.y - from.y)
      const vertex = (point: typeof from, across: number, end: 0 | 1) => {
        const spot = at(point.out / width, end)
        return {
          at: [spot.x, point.y, spot.z] as const,
          normal: (axis === 'z' ? [0, point.ny, sign * point.no] : [sign * point.no, point.ny, 0]) as [number, number, number],
          uv: [(axis === 'z' ? spot.x : spot.z) / GRAIN.along + shift + seed, across / GRAIN.across + shift * 3 + seed] as const,
          plan: [((axis === 'z' ? spot.x : spot.z) - middle) / PLAN.rim.along + 0.5, (across - crest) / PLAN.rim.across + 0.5] as const,
        }
      }
      builder.face([vertex(from, arc, 0), vertex(from, arc, 1), vertex(to, next, 1), vertex(to, next, 0)])
      arc = next
    })
  }
}

const place = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z)
const up = [0, 1, 0] as const

/** Kenarlara yaklaştıkça koyulaşan keçe zemin, çerçevenin dibindeki kapanmayı taklit eder. */
function felt(builder: MeshBuilder, { x0, x1, z0, z1 }: Rect) {
  const steps = [0, 0.06, 0.15, 0.3, 0.55, 0.95]
  const grid = (low: number, high: number) => {
    const inner = steps.filter(step => step < (high - low) / 2)
    return [...inner.map(step => low + step), ...inner.map(step => high - step).reverse()]
  }
  const shade = (x: number, z: number) =>
    [x - x0, x1 - x, z - z0, z1 - z].reduce((light, distance) => light * (1 - 0.5 * Math.exp(-distance / 0.2)), 1)
  const [xs, zs] = [grid(x0, x1), grid(z0, z1)]
  const vertex = (x: number, z: number) => ({ at: [x, 0, z] as const, normal: up, uv: [x / 2, z / 2] as const, shade: shade(x, z), plan: [(x - PLAN.felt.x0) / PLAN.felt.width, (z - PLAN.felt.z0) / PLAN.felt.depth] as const })
  for (let i = 1; i < xs.length; i++) {
    for (let j = 1; j < zs.length; j++) {
      builder.face([vertex(xs[i - 1]!, zs[j - 1]!), vertex(xs[i]!, zs[j - 1]!), vertex(xs[i]!, zs[j]!), vertex(xs[i - 1]!, zs[j]!)])
    }
  }
}

/** Kenarları görünen ince üçgen levha. Pirinç taban geniş, ahşap kakma dar ve bir tık yüksektir. */
function triangle(builder: MeshBuilder, slot: number, inset: number, top: number) {
  const { x, side } = slotAxis(slot)
  const base = side * (halfDepth - 0.02 - inset * 0.6)
  const tip = side * (halfDepth - pointLength + inset * 6)
  const half = 0.47 - inset
  const uv = (px: number, pz: number) => [pz / GRAIN.along + slot * 0.37, px / GRAIN.across + slot * 0.21] as const
  const plan = (px: number, pz: number) => [(px - x) / PLAN.point.width + 0.5, (halfDepth - side * pz) / PLAN.point.length] as const
  const outline = [[x - half, base], [x + half, base], [x, tip]] as const
  builder.face(outline.map(([px, pz]) => ({ at: [px, top, pz], normal: up, uv: uv(px, pz), plan: plan(px, pz) })))
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % 3]!
    const length = Math.hypot(bx - ax, bz - az)
    const middle = [x, (2 * base + tip) / 3] as const
    const flip = (bz - az) * (ax - middle[0]) - (bx - ax) * (az - middle[1]) < 0 ? -1 : 1
    const normal = [flip * (bz - az) / length, 0, -flip * (bx - ax) / length] as const
    builder.face([[ax, 0, az], [bx, 0, bz], [bx, top, bz], [ax, top, az]].map(at => ({ at: at as [number, number, number], normal, uv: uv(at[0]!, at[2]!), plan: plan(at[0]!, at[2]!) })))
  })
}

/** Bakanın oynama yönü: uzak sağdan sola, sonra yakın sıradan kendi evine dönen ince kakma ok. */
function directionArrow(builder: MeshBuilder) {
  const [cx, r, half, y] = [-3.95, 0.42, 0.045, 0.012]
  const path = [
    [cx + 1.5, -r, 0, -1],
    ...Array.from({ length: 13 }, (_, i) => {
      const angle = -Math.PI / 2 - i * Math.PI / 12
      return [cx + r * Math.cos(angle), r * Math.sin(angle), Math.cos(angle), Math.sin(angle)]
    }),
    [cx + 1.25, r, 0, 1],
  ] as [number, number, number, number][]
  const vertex = ([x, z, nx, nz]: [number, number, number, number], offset: number) =>
    ({ at: [x + nx * offset, y, z + nz * offset] as const, normal: up, uv: [x, z] as const })
  path.slice(1).forEach((to, i) => {
    const from = path[i]!
    builder.face([vertex(from, -half), vertex(from, half), vertex(to, half), vertex(to, -half)])
  })
  builder.face([[cx + 1.2, r - 0.2], [cx + 1.62, r], [cx + 1.2, r + 0.2]].map(([x, z]) => ({ at: [x!, y, z!], normal: up, uv: [x!, z!] })))
}

function hinges(brass: MeshBuilder, dark: MeshBuilder) {
  for (const z of [-5.34, 5.34]) {
    for (const side of [-1, 1]) {
      brass.add(new RoundedBoxGeometry(0.36, 0.03, 0.72, 2, 0.012), place(side * 0.22, rimTop + 0.004, z))
      for (const end of [-0.24, 0.24]) {
        dark.add(new CylinderGeometry(0.045, 0.045, 0.01, 12), place(side * 0.26, rimTop + 0.02, z + end))
      }
    }
    brass.add(new CylinderGeometry(0.05, 0.05, 0.76, 14), new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, rimTop + 0.012, z))
  }
}

export type TableParts = Record<'walnut' | 'felt' | 'red' | 'light' | 'brass' | 'arrow' | 'dark', BufferGeometry>

/** Masanın durağan parçaları, malzeme başına tek geometri. */
export function buildTable(): TableParts {
  const parts = {
    walnut: new MeshBuilder(), felt: new MeshBuilder(), red: new MeshBuilder(), light: new MeshBuilder(),
    brass: new MeshBuilder(), arrow: new MeshBuilder(), dark: new MeshBuilder(),
  }
  const depth = { z0: -halfDepth, z1: halfDepth }
  const left = { x0: -wingEnd, x1: -wingStart, ...depth }
  const right = { x0: wingStart, x1: wingEnd, ...depth }
  const tray = { x0: trayStart, x1: trayEnd, ...depth }
  // İki kanat köprüde ince bir aralıkla ayrılır, menteşeler bu aralığı örter.
  const bridge = wingStart - 0.012
  const between = trayStart - wingEnd
  const frames: [Rect, Widths][] = [
    [left, { left: rim, right: bridge, near: rim, far: rim }],
    [right, { left: bridge, right: between, near: rim, far: rim }],
    [tray, { left: 0, right: rim, near: rim, far: rim }],
  ]
  frames.forEach(([rect, widths], i) => {
    sweep(parts.walnut, rect, widths, rimProfile, i * 0.29)
    sweep(parts.brass, rect, i === 2 ? widths : { ...widths, [i === 0 ? 'right' : 'left']: 0 }, stripProfile, 0)
    felt(parts.felt, rect)
  })
  // İki oyuncunun cebini ayıran alçak bölme.
  const pocket = (trayStart + trayEnd) / 2
  parts.walnut.add(new RoundedBoxGeometry(trayEnd - trayStart, 0.3, 0.2, 2, 0.05), place(pocket, 0.14, 0), undefined, (x, _, z) => [(x - pocket) / PLAN.rim.along + 0.5, z / PLAN.rim.across + 0.5])
  for (let slot = 1; slot <= 24; slot++) {
    triangle(parts.brass, slot, 0, inlay * 0.55)
    triangle(slot % 2 === 1 ? parts.red : parts.light, slot, 0.035, inlay)
  }
  directionArrow(parts.arrow)
  hinges(parts.brass, parts.dark)
  return Object.fromEntries(Object.entries(parts).map(([name, builder]) => [name, builder.build()])) as TableParts
}
