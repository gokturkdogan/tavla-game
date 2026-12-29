import { BoxGeometry, CircleGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, Shape, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three'
import { hookahIds, type HookahId, type TreatId } from '@/shop'
import { flavors, hookah, HOOKAH_SMOKE } from './hookah'
import type { Point } from './mesh-builder'
import { hash } from './noise'
import { cube, Kit, mix, place, plate, spoon, tint, wedge, type Place, type TreatParts } from './treat-kit'
import { ayran, gazoz, kestane, kunefe, meyve, midye, pasta, salep } from './treat-kitchen'

// Masaya konan ikramlar. Hepsi burada kesit ve basit gövdelerden kurulur, indirilen model yoktur.
// Taban y = 0 düzlemindedir, hiçbiri TREAT_RADIUS dışına taşmaz.

export const TREAT_RADIUS = 1.05
/** Nargile dışındaki en uzun ikramın (semaver) boyu, kadraj buna göre açılır. */
export const TREAT_HEIGHT = 2.3
/** Tütenler: dumanın çıktığı yükseklik, rengi, süresi, küme sayısı, boyu ve koyuluğu. */
export type Steam = { readonly from: number; readonly color: string; readonly seconds: number; readonly puffs: number; readonly size: number; readonly thick: number }
const steamed = (from: number): Steam => ({ from, color: '#ffffff', seconds: 5.2, puffs: 3, size: 1, thick: 0.42 })
export const steamOf: Partial<Record<TreatId, Steam>> = {
  cay: steamed(1.5), kahve: steamed(0.8), semaver: steamed(2.2), salep: steamed(1.1), kestane: steamed(0.9),
  ...Object.fromEntries(hookahIds.map(id => [id, { from: HOOKAH_SMOKE, color: flavors[id].smoke, seconds: 9, puffs: 5, size: 1.45, thick: 0.6 }])),
}

/** İnce belli bardakta demli çay, iki küp şeker. */
function cay(kit: Kit) {
  plate(kit, 1, '#f7f1e6', '#b3202a')
  const at: Place = { at: [0.06, 0.07, -0.04] }
  const wall = [[0.34, 0.04], [0.4, 0.16], [0.44, 0.38], [0.41, 0.62], [0.335, 0.88], [0.32, 1.02], [0.36, 1.22], [0.43, 1.45], [0.46, 1.58]] as const
  kit.lathe('cam', [[0, 0], [0.33, 0], ...wall, [0.445, 1.59], ...[...wall].reverse().map(([r, y]) => [r - 0.03, y + 0.02] as const), [0, 0.07]], '#ffffff', at)
  // Çay dipte koyu, ağza doğru tavşankanı.
  kit.lathe('parlak', [[0, 0.09], [0.31, 0.09], ...wall.slice(1, 7).map(([r, y]) => [r - 0.035, y] as const), [0.37, 1.34]],
    (_x, y) => mix('#7d1a06', '#c23a0c', y / 1.4), at)
  // Düz sıvı yüzü mattır: parlak olsa eğik bakışta odanın ışığını ayna gibi gösterip beyazlar.
  kit.lathe('mat', [[0.37, 1.34], [0.36, 1.345], [0, 1.335]], (x, _y, z) => mix('#d2521a', '#8e2408', Math.hypot(x - 0.06, z + 0.04) / 0.37), at)
  kit.add('metal', new TorusGeometry(0.452, 0.014, 6, 40), '#e8bb5a', { at: [0.06, 1.65, -0.04], turn: [Math.PI / 2, 0, 0] })
  spoon(kit, { at: [-0.62, 0.17, 0.52], turn: [0, 0.35, 0] })
  kit.add('mat', cube(0.2), '#ffffff', { at: [-0.62, 0.22, -0.24], turn: [0, 0.4, 0] })
  kit.add('mat', cube(0.2), '#fbf7ef', { at: [-0.5, 0.2, -0.5], turn: [0, 1.1, 0.1] })
}

/** Porselen fincanda köpüklü Türk kahvesi, yanında bir lokum. */
function kahve(kit: Kit) {
  plate(kit, 1, '#fbf8f2', '#1f5fa0')
  const at: Place = { at: [0.08, 0.06, 0] }
  kit.lathe('parlak', [[0, 0], [0.27, 0], [0.29, 0.06], [0.42, 0.22], [0.49, 0.46], [0.51, 0.7], [0.495, 0.715], [0.475, 0.7], [0.455, 0.46], [0.38, 0.24], [0, 0.12]],
    (_x, y) => tint(y > 0.4 && y < 0.6 ? '#2c6cb0' : '#fbf8f2'), at)
  kit.add('metal', new TorusGeometry(0.496, 0.014, 6, 44), '#dfae50', { at: [0.08, 0.772, 0], turn: [Math.PI / 2, 0, 0] })
  // Köpük kenarda açık, ortada koyudur.
  kit.lathe('mat', [[0.47, 0.6], [0.43, 0.612], [0.36, 0.612], [0.28, 0.606], [0.14, 0.604], [0, 0.604]],
    (x, _y, z) => mix('#3c1a09', '#b07a48', (Math.hypot(x - 0.08, z) - 0.2) / 0.22), at)
  kit.tube('parlak', [[0.55, 0.62, 0], [0.8, 0.62, 0], [0.86, 0.42, 0], [0.7, 0.26, 0], [0.5, 0.27, 0]], 0.045, '#fbf8f2')
  kit.add('mat', cube(0.27, 0.05), '#f3b3c1', { at: [-0.62, 0.24, 0.32], turn: [0, 0.5, 0] })
  spoon(kit, { at: [-0.35, 0.18, -0.68], turn: [0, 0.12, 0] })
}

/** Susamlı, iki şeritten burulmuş simit. */
function simit(kit: Kit) {
  plate(kit, 1.02, '#efe3cd', '#2f7f78')
  const strand = (shift: number): Point[] => Array.from({ length: 36 }, (_, i) => {
    const around = i / 36 * 2 * Math.PI
    const twist = around * 5 + shift
    const r = 0.62 + 0.105 * Math.cos(twist)
    return [r * Math.cos(around), 0.27 + 0.105 * Math.sin(twist), r * Math.sin(around)]
  })
  for (const shift of [0, Math.PI]) {
    kit.tube('mat', strand(shift), 0.145, (_x, y) => mix('#8a4517', '#cf8436', (y - 0.12) / 0.4), { closed: true, steps: 120 })
  }
  for (let i = 0; i < 130; i++) {
    const [around, tilt] = [hash(i, 1, 7) * 2 * Math.PI, (hash(i, 2, 7) - 0.5) * 2.3]
    const twist = Math.cos(around * 10) * 0.02
    const r = 0.62 + (0.235 + twist) * Math.sin(tilt)
    kit.add('mat', new IcosahedronGeometry(0.034, 0), i % 3 ? '#f7e4b4' : '#e9c887', {
      at: [r * Math.cos(around), 0.27 + (0.235 + twist) * Math.cos(tilt), r * Math.sin(around)], turn: [0, hash(i, 3, 7) * 6, 0], size: [1.5, 0.75, 0.9],
    })
  }
}

/** Kâsede karışık çerez. */
function cerez(kit: Kit) {
  kit.lathe('parlak', [[0, 0], [0.42, 0], [0.45, 0.07], [0.72, 0.2], [0.93, 0.45], [0.97, 0.6], [0.95, 0.625], [0.92, 0.6], [0.86, 0.45], [0.6, 0.24], [0, 0.16]],
    '#1b7f80', {}, 56)
  kit.add('parlak', new TorusGeometry(0.955, 0.02, 6, 56), '#e6b04c', { at: [0, 0.615, 0], turn: [Math.PI / 2, 0, 0] })
  kit.add('mat', new CylinderGeometry(0.8, 0.5, 0.2, 32), '#7a4c25', { at: [0, 0.39, 0] })
  const nuts = [
    { color: '#c98a4b', size: [1, 0.8, 0.72] }, { color: '#a8622f', size: [0.85, 0.85, 0.85] }, { color: '#dcc89a', size: [1.15, 0.7, 0.75] },
    { color: '#8fae4d', size: [0.8, 0.55, 0.6] }, { color: '#e2b368', size: [0.72, 0.72, 0.72] }, { color: '#6e3a1c', size: [1.2, 0.62, 0.7] },
  ] as const
  for (let i = 0; i < 74; i++) {
    // Altın açı, taneler kâseye üst üste binmeden yayılır.
    const r = 0.8 * Math.sqrt((i + 0.5) / 74)
    const around = i * 2.39996
    const { color, size } = nuts[Math.floor(hash(i, 4, 1) * nuts.length)]!
    kit.ball('mat', 0.125, (_x, y) => mix('#5a3518', color, 0.45 + (y - 0.5) * 2.2), {
      at: [r * Math.cos(around), 0.52 + 0.2 * (1 - (r / 0.8) ** 2) + 0.05 * hash(i, 5, 1), r * Math.sin(around)],
      turn: [hash(i, 6, 1) * 0.9, hash(i, 7, 1) * 6.28, hash(i, 8, 1) * 0.9], size,
    }, 9)
  }
}

/** Pudra şekerli lokumlar, iki kat. */
function lokum(kit: Kit) {
  plate(kit, 1.03, '#3b2a5c', '#e3b55c')
  const colors = ['#f08aa4', '#f6d488', '#a8cf86', '#f7b7a0', '#e9739a', '#fbe7b2', '#bfe0a4', '#f29c8c', '#f6c0d0']
  const at = (i: number): Point => (i < 7
    ? i === 6 ? [0, 0.24, 0] : [0.47 * Math.cos(i * Math.PI / 3), 0.24, 0.47 * Math.sin(i * Math.PI / 3)]
    : [0.21 * (i === 7 ? 1 : -1), 0.57, 0.1 * (i === 7 ? 1 : -1)])
  colors.forEach((color, i) => {
    const [x, y, z] = at(i)
    // Üst yüz pudralıdır.
    kit.add('mat', cube(0.34, 0.055), (_x, height) => mix(color, '#fff8f2', height > y + 0.13 ? 0.72 : 0.12), { at: [x, y, z], turn: [0, i * 0.7, 0] })
    for (let k = 0; k < 4; k++) {
      kit.add('mat', new IcosahedronGeometry(0.03, 0), k % 2 ? '#7fa24a' : '#ffffff', { at: [x + (hash(i, k, 5) - 0.5) * 0.26, y + 0.175, z + (hash(i, k, 6) - 0.5) * 0.26], turn: [k, i, 0] })
    }
  })
}

/** Buzlu limonata: limon dilimi, nane ve çizgili pipet. */
function limonata(kit: Kit) {
  kit.lathe('mat', [[0, 0], [0.7, 0], [0.72, 0.03], [0.7, 0.06], [0, 0.06]], (x, _y, z) => mix('#c98f55', '#a86f3a', Math.sin(Math.hypot(x, z) * 60) * 0.5 + 0.5))
  const at: Place = { at: [0, 0.06, 0] }
  kit.lathe('cam', [[0, 0], [0.42, 0], [0.44, 0.04], [0.57, 1.72], [0.555, 1.745], [0.535, 1.72], [0.41, 0.1], [0, 0.1]], '#ffffff', at)
  kit.lathe('parlak', [[0, 0.11], [0.4, 0.11], [0.5, 1.36], [0.49, 1.375], [0, 1.37]], (_x, y) => mix('#f3c21f', '#fbe473', y / 1.4), at)
  for (const [x, z, turn] of [[-0.17, 0.12, 0.3], [0.14, -0.2, 1.1], [0.2, 0.2, 0.7]] as const) kit.add('cam', cube(0.27, 0.05), '#eafaff', { at: [x, 1.46, z], turn: [0.3, turn, 0.2] })
  const slice: Place = { at: [0.5, 1.72, 0.12], turn: [0, 0.35, 0] }
  const wheel = (radius: number, depth: number) => new CylinderGeometry(radius, radius, depth, 28).rotateX(Math.PI / 2)
  kit.add('parlak', wheel(0.33, 0.07), '#f5c81d', slice).add('parlak', wheel(0.295, 0.076), '#fffbe0', slice)
  for (let i = 0; i < 8; i++) {
    const wedge = new CircleGeometry(0.25, 4, i * Math.PI / 4 + 0.07, Math.PI / 4 - 0.14)
    for (const face of [1, -1]) {
      const side = (face === 1 ? wedge.clone() : wedge.clone().rotateY(Math.PI)).translate(0, 0, face * 0.041).applyMatrix4(place(slice))
      kit.add('parlak', side, '#f7d93c')
    }
    wedge.dispose()
  }
  const straw = new CylinderGeometry(0.05, 0.05, 1.95, 10, 14)
  kit.add('parlak', straw, (_x, y) => tint(Math.floor(y * 7.2) % 2 ? '#ffffff' : '#d8344a'), { at: [-0.18, 1.2, -0.1], turn: [0.1, 0, 0.24] })
  for (const [turn, tilt] of [[0, 0.5], [2.1, 0.4], [4.2, 0.55]] as const) {
    kit.ball('mat', 0.15, '#3f9a45', { at: [-0.1 + 0.11 * Math.cos(turn), 1.56, 0.26 + 0.11 * Math.sin(turn)], turn: [0, -turn, tilt], size: [1.1, 0.16, 0.62] }, 10)
  }
}

/** Tabakta üç dilim karpuz. */
function karpuz(kit: Kit) {
  plate(kit, 1.04, '#f6f3ea', '#3f8a5a')
  for (let i = 0; i < 3; i++) {
    const around = i * 2 * Math.PI / 3 + 0.5
    const matrix = place({ at: [-0.1 * Math.cos(around), 0.1 + i * 0.015, 0.1 * Math.sin(around)], turn: [0, around, 0.13] })
    const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
    const angle = 1.25
    kit.add('parlak', move(wedge(0, 0.79, angle, 0.27)), '#e8313f')
    kit.add('parlak', move(wedge(0.79, 0.86, angle, 0.27)), '#f3f4d2')
    kit.add('parlak', move(wedge(0.86, 0.96, angle, 0.27)), '#2c7a3c')
    for (const [r, turn] of [[0.36, 0.05], [0.52, 0.3], [0.52, -0.28], [0.66, 0.04], [0.67, 0.42], [0.67, -0.44]] as const) {
      kit.add('parlak', move(new SphereGeometry(0.035, 8, 5).scale(1.5, 0.6, 0.9).rotateY(turn).translate(r * Math.cos(turn), 0.275, -r * Math.sin(turn))), '#20120e')
    }
  }
}

/** Gümüş kupta üç top dondurma, kiraz ve külah gofreti. */
function dondurma(kit: Kit) {
  kit.lathe('metal', [[0, 0], [0.46, 0], [0.47, 0.04], [0.2, 0.1], [0.1, 0.2], [0.1, 0.36], [0.26, 0.48], [0.56, 0.62], [0.72, 0.86], [0.74, 0.92], [0.72, 0.93], [0.69, 0.88], [0.5, 0.68], [0, 0.6]], '#dfe3e6', {}, 48)
  const scoops = [['#fff1cf', '#efd9a4', 0], ['#f79ab2', '#e06f90', 1], ['#b7d58a', '#8fb560', 2]] as const
  for (const [light, dark, i] of scoops) {
    const around = i * 2 * Math.PI / 3 + 0.4
    const ball = new SphereGeometry(0.4, 26, 18)
    const { position } = ball.attributes
    // Yüzeyi kaşık izi gibi hafif pürüzlüdür.
    for (let k = 0; k < position!.count; k++) {
      const [x, y, z] = [position!.getX(k), position!.getY(k), position!.getZ(k)]
      const bump = 1 + 0.028 * Math.sin(x * 21 + i) * Math.sin(y * 26) + 0.024 * Math.sin(z * 24 + x * 11)
      position!.setXYZ(k, x * bump, y * bump, z * bump)
    }
    ball.computeVertexNormals()
    kit.add('mat', ball, (_x, y) => mix(dark, light, (y - 0.75) / 0.45), { at: [0.33 * Math.cos(around), 1.02, 0.33 * Math.sin(around)] })
  }
  kit.ball('parlak', 0.14, '#c4122f', { at: [0.02, 1.48, 0.02] }, 16)
  kit.tube('mat', [[0.02, 1.58, 0.02], [0.05, 1.76, 0.04], [0.17, 1.88, 0.02]], 0.014, '#5a7a2c', { steps: 8 })
  const wafer = new BoxGeometry(0.34, 0.95, 0.055, 6, 14, 1)
  kit.add('mat', wafer, (x, y) => tint((Math.floor(y * 9) + Math.floor(x * 11)) % 2 ? '#d99a4c' : '#b87430'), { at: [-0.16, 1.38, -0.42], turn: [-0.28, 0.25, 0.16] })
}

/** Fıstıklı baklava dilimleri. */
function baklava(kit: Kit) {
  plate(kit, 1.04, '#f4eee2', '#b88a3a')
  const long = 0.42
  const wide = 0.24
  const outline = (grow: number) => {
    const shape = new Shape()
    shape.moveTo(long + grow, 0).lineTo(0, wide + grow).lineTo(-long - grow, 0).lineTo(0, -wide - grow).closePath()
    return shape
  }
  const layer = (grow: number, height: number) => new ExtrudeGeometry(outline(grow), { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2)
  for (let i = 0; i < 6; i++) {
    const around = i * Math.PI / 3 + 0.2
    const matrix = place(i < 5
      ? { at: [0.55 * Math.cos(i * 2 * Math.PI / 5 + 0.2), 0.08, 0.55 * Math.sin(i * 2 * Math.PI / 5 + 0.2)], turn: [0, -(i * 2 * Math.PI / 5 + 0.2), 0] }
      : { at: [0, 0.43, 0], turn: [0, around, 0] })
    const move = (geometry: BufferGeometry, y: number) => geometry.translate(0, y, 0).applyMatrix4(matrix)
    for (let k = 0; k < 7; k++) kit.add('parlak', move(layer(k % 2 ? 0 : 0.018, 0.045), k * 0.045), k === 3 ? '#7f9b3a' : k % 2 ? '#c27a26' : '#eab85e')
    kit.add('parlak', move(layer(0.005, 0.02), 0.315), '#dc8f2c')
    for (let k = 0; k < 16; k++) {
      const [u, v] = [(hash(i, k, 11) - 0.5) * 0.36, (hash(i, k, 12) - 0.5) * 0.2]
      kit.add('mat', move(new IcosahedronGeometry(0.036, 0).rotateY(k).translate(u, 0.35 + 0.03 * hash(i, k, 13), v), 0), k % 3 ? '#6f9a2f' : '#9cc04e')
    }
  }
}

/** Pirinç semaver, üstünde demlik. */
function semaver(kit: Kit) {
  const brass = '#e0a648'
  kit.lathe('parlak', [[0, 0], [0.98, 0], [1.02, 0.05], [1, 0.08], [0.92, 0.05], [0, 0.05]], (x, _y, z) => tint(Math.hypot(x, z) > 0.86 ? '#c9953f' : '#8c2f22'), {}, 56)
  kit.lathe('metal', [[0, 0.05], [0.44, 0.05], [0.46, 0.12], [0.3, 0.2], [0.27, 0.32], [0.42, 0.44], [0.56, 0.7], [0.6, 1], [0.57, 1.28], [0.46, 1.4], [0.48, 1.45], [0.36, 1.5], [0.24, 1.54], [0.25, 1.62], [0, 1.62]], brass, {}, 48)
  for (const y of [0.72, 1.26]) kit.add('metal', new TorusGeometry(y === 0.72 ? 0.575 : 0.582, 0.022, 6, 48), '#c17a35', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] })
  for (const side of [1, -1]) {
    kit.tube('metal', [[side * 0.55, 1.2, 0], [side * 0.86, 1.24, 0], [side * 0.88, 0.94, 0], [side * 0.58, 0.88, 0]], 0.045, brass)
    kit.ball('mat', 0.085, '#4a2413', { at: [side * 0.885, 1.09, 0], size: [0.8, 1.7, 0.8] })
  }
  // Musluk bakana dönüktür.
  kit.tube('metal', [[0, 0.62, 0.5], [0, 0.6, 0.72], [0, 0.56, 0.86], [0, 0.44, 0.88]], 0.05, brass, { steps: 12 })
  kit.add('metal', new CylinderGeometry(0.03, 0.03, 0.2, 8), brass, { at: [0, 0.7, 0.72] })
  kit.add('metal', new BoxGeometry(0.24, 0.05, 0.05), '#c17a35', { at: [0, 0.81, 0.72] })
  const pot: Place = { at: [0, 1.62, 0] }
  kit.lathe('parlak', [[0, 0], [0.2, 0], [0.33, 0.1], [0.36, 0.24], [0.29, 0.38], [0.18, 0.43], [0.19, 0.46], [0.1, 0.52], [0, 0.54]],
    (_x, y) => tint(y > 1.8 && y < 1.93 ? '#e3b04b' : '#a3242c'), pot, 36)
  kit.ball('metal', 0.055, brass, { at: [0, 2.2, 0] })
  kit.tube('parlak', [[0.3, 1.78, 0], [0.46, 1.84, 0], [0.52, 1.99, 0]], 0.045, '#a3242c', { steps: 10 })
  kit.tube('parlak', [[-0.3, 1.94, 0], [-0.5, 1.96, 0], [-0.52, 1.8, 0], [-0.34, 1.74, 0]], 0.035, '#a3242c', { steps: 12 })
}

const recipes: Record<TreatId, (kit: Kit) => void> = {
  cay, simit, kahve, cerez, lokum, limonata, karpuz, dondurma, baklava, semaver, ayran, gazoz, kestane, salep, midye, meyve, pasta, kunefe,
  ...Object.fromEntries(hookahIds.map(id => [id, (kit: Kit) => hookah(kit, id)])) as Record<HookahId, (kit: Kit) => void>,
}

export function treatParts(id: TreatId): TreatParts {
  const kit = new Kit()
  recipes[id](kit)
  return kit.build()
}
