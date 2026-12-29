import { CylinderGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry } from 'three'
import type { HookahId } from '@/shop'
import type { Point } from './mesh-builder'
import { hash } from './noise'
import { cube, mix, place, tint, wedge, type Kit } from './treat-kit'

// Nargile: suyu aromasının renginde cam gövde, pirinç gövde borusu, lüle, köz ve tabana dolanan marpuç.
// Aroması dibindeki meyveden de anlaşılır, yalnız renge bırakılmaz.

/** Lülenin tepesi. Kadraj nargile için buna göre açılır. */
export const HOOKAH_HEIGHT = 2.8
export const HOOKAH_SMOKE = 2.62

type Flavor = { readonly water: string; readonly deep: string; readonly hose: string; readonly smoke: string; readonly fruit: (kit: Kit) => void }

/** Meyvenin yeri: marpucun dolanmadığı, bakana dönük ön sağ köşe. */
const SPOT: Point = [0.5, 0, 0.57]
const beside = (x: number, y: number, z: number): Point => [SPOT[0] + x, SPOT[1] + y, SPOT[2] + z]

function apple(kit: Kit, at: Point, size: number, light: string, dark: string) {
  kit.lathe('parlak', [[0, 0.06], [0.1, 0], [0.22, 0.06], [0.3, 0.24], [0.29, 0.42], [0.17, 0.53], [0.05, 0.5], [0, 0.44]], (_x, y) => mix(dark, light, (y - at[1]) / (0.45 * size)), { at, size }, 24)
  kit.tube('mat', [[at[0], at[1] + 0.44 * size, at[2]], [at[0] + 0.03, at[1] + 0.68 * size, at[2]]], 0.016, '#4a2b14', { steps: 4 })
}
const leaf = (kit: Kit, at: Point, turn: number, tilt: number, size: number, color: string) =>
  kit.ball('mat', 0.2, (x, _y, z) => mix(color, '#123d1f', hash(Math.round(x * 40), Math.round(z * 40), 3) * 0.35), { at, turn: [0, turn, tilt], size: [1.15 * size, 0.14 * size, 0.6 * size] }, 12)

export const flavors: Record<HookahId, Flavor> = {
  'nargile-elma': {
    water: '#e0402f', deep: '#8c1218', hose: '#8e1f22', smoke: '#ffd2c4',
    fruit(kit) {
      apple(kit, beside(-0.16, 0, 0.12), 0.8, '#e2352c', '#8c1218')
      apple(kit, beside(0.19, 0, -0.16), 0.68, '#b6d544', '#5f8a1f')
    },
  },
  'nargile-nane': {
    water: '#35c9a5', deep: '#0c6a58', hose: '#0f6b57', smoke: '#bdf6e2',
    fruit(kit) {
      for (let i = 0; i < 7; i++) leaf(kit, beside(0.11 * Math.cos(i * 2.4), 0.09 + i * 0.045, 0.11 * Math.sin(i * 2.4)), -i * 2.4, 0.35, 0.92, i % 2 ? '#48b35a' : '#2f9147')
    },
  },
  'nargile-uzum': {
    water: '#8a45c9', deep: '#3a1466', hose: '#432070', smoke: '#dcc4ff',
    fruit(kit) {
      const rows = [[0.1, 5, 0.17], [0.25, 4, 0.12], [0.39, 2, 0.06]] as const
      for (const [y, count, r] of rows) for (let i = 0; i < count; i++) {
        kit.ball('parlak', 0.108, (_x, height) => mix('#3b1560', '#8d4bc4', (height - 0.02) / 0.5), { at: beside(r * Math.cos(i * 6.283 / count + y * 9), y, r * Math.sin(i * 6.283 / count + y * 9)) }, 12)
      }
      leaf(kit, beside(0.02, 0.52, -0.02), 0.6, 0.2, 0.9, '#5f9a3a')
    },
  },
  'nargile-karpuz': {
    water: '#ff5a72', deep: '#a3172f', hose: '#1f6b38', smoke: '#ffc2cd',
    fruit(kit) {
      const matrix = place({ at: beside(-0.2, 0.36, -0.02), turn: [1.15, 0.2, 0.05], size: 0.6 })
      const cut = (inner: number, outer: number, color: string) => kit.add('parlak', wedge(inner, outer, 1.5, 0.2).applyMatrix4(matrix), color)
      cut(0, 0.62, '#ee3346'); cut(0.62, 0.69, '#f3f4d2'); cut(0.69, 0.8, '#23713a')
      for (const [r, turn] of [[0.3, 0], [0.48, 0.35], [0.48, -0.35]] as const) {
        kit.add('parlak', new SphereGeometry(0.035, 8, 5).scale(1.4, 0.7, 0.9).rotateY(turn).translate(r * Math.cos(turn), 0.205, -r * Math.sin(turn)).applyMatrix4(matrix), '#20120e')
      }
    },
  },
  'nargile-seftali': {
    water: '#ffa257', deep: '#c2521a', hose: '#b0541f', smoke: '#ffd9b0',
    fruit(kit) {
      kit.ball('mat', 0.27, (x, y) => mix('#ffb65e', '#e2502f', (x - SPOT[0] + 0.25) * 1.5 + y * 0.4), { at: beside(0, 0.26, 0), size: [1, 0.96, 1] }, 24)
      kit.tube('mat', [beside(0, 0.53, 0.02), beside(0.03, 0.4, 0.23), beside(0.02, 0.2, 0.275)], 0.012, '#b23c22', { steps: 10 })
      leaf(kit, beside(0.14, 0.56, -0.04), -0.4, 0.3, 0.85, '#4f9a3f')
    },
  },
  'nargile-gul': {
    water: '#ff7db4', deep: '#ad1f5e', hose: '#9a2358', smoke: '#ffc9e0',
    fruit(kit) {
      // Yapraklar içten dışa açılır.
      for (let i = 0; i < 13; i++) {
        const open = i / 12
        const [around, r] = [i * 2.4, 0.03 + 0.15 * open]
        kit.ball('mat', 0.15, mixOf('#c2185b', '#ff8fbd', open), {
          at: beside(r * Math.cos(around), 0.33 - 0.17 * open, r * Math.sin(around)), turn: [0, -around, 1.25 - 0.75 * open], size: [1.05, 0.2, 0.95],
        }, 12)
      }
      for (const turn of [0.4, 2.6, 4.6]) leaf(kit, beside(0.17 * Math.cos(turn), 0.05, 0.17 * Math.sin(turn)), -turn, 0.1, 0.72, '#3f8a45')
    },
  },
  'nargile-kahve': {
    water: '#8a5230', deep: '#3a1d0e', hose: '#2f1a10', smoke: '#ecd8c0',
    fruit(kit) {
      for (let i = 0; i < 15; i++) {
        const r = 0.23 * Math.sqrt((i + 0.4) / 15)
        const at = beside(r * Math.cos(i * 2.4), 0.06 + 0.13 * (1 - r / 0.23), r * Math.sin(i * 2.4))
        const turn: Point = [hash(i, 1, 9) * 0.7 - 0.35, hash(i, 2, 9) * 6, 0]
        kit.ball('parlak', 0.1, '#5a2f17', { at, turn, size: [1.2, 0.62, 0.85] }, 12)
        kit.add('mat', new CylinderGeometry(0.012, 0.012, 0.19, 5).rotateZ(Math.PI / 2).translate(0, 0.062, 0), '#24100a', { at, turn })
      }
    },
  },
}

function mixOf(from: string, to: string, t: number) {
  const color = mix(from, to, t)
  return () => color
}

const BRASS = '#e3ad4f'

export function hookah(kit: Kit, id: HookahId) {
  const { water, deep, hose, fruit } = flavors[id]
  // Cam gövde. İçindeki su aşağıda koyulaşır, üstünde hava boşluğu kalır.
  const wall = [[0.4, 0.04], [0.53, 0.14], [0.6, 0.34], [0.55, 0.56], [0.38, 0.76], [0.23, 0.92], [0.2, 1.06]] as const
  kit.lathe('parlak', [[0, 0.05], [0.37, 0.05], [0.5, 0.15], [0.57, 0.34], [0.525, 0.55], [0.45, 0.64], [0, 0.64]], (_x, y) => mix(deep, water, y / 0.6), {}, 44)
  kit.lathe('cam', [[0, 0], [0.38, 0], ...wall, [0.235, 1.1], [0.17, 1.06], ...[...wall].reverse().slice(1).map(([r, y]) => [r - 0.03, y] as const)], '#ffffff', {}, 44)
  kit.lathe('metal', [[0, 0], [0.43, 0], [0.45, 0.03], [0.42, 0.075], [0.36, 0.06], [0, 0.03]], BRASS, {}, 44)
  // Gövdeyi saran pirinç bezeme.
  kit.add('metal', new TorusGeometry(0.605, 0.022, 6, 48), BRASS, { at: [0, 0.35, 0], turn: [Math.PI / 2, 0, 0] })
  for (let i = 0; i < 9; i++) {
    const around = i * 2 * Math.PI / 9
    const on = (r: number, y: number, shift = 0): Point => [r * Math.cos(around + shift), y, r * Math.sin(around + shift)]
    kit.tube('metal', [on(0.605, 0.36, -0.34), on(0.585, 0.53, -0.17), on(0.5, 0.64), on(0.585, 0.53, 0.17), on(0.605, 0.36, 0.34)], 0.011, BRASS, { steps: 12 })
  }

  // Gövde borusu: boğumlar ışığı kırar, uzaktan da nargile olduğu okunur.
  kit.lathe('metal', [
    [0, 1.02], [0.25, 1.02], [0.27, 1.06], [0.25, 1.12], [0.13, 1.16], [0.1, 1.22], [0.17, 1.29], [0.21, 1.37], [0.17, 1.45], [0.09, 1.5], [0.075, 1.6],
    [0.12, 1.65], [0.075, 1.7], [0.07, 1.82], [0.15, 1.9], [0.17, 1.97], [0.12, 2.04], [0.07, 2.08], [0.07, 2.18], [0, 2.18],
  ], BRASS, {}, 28)
  kit.lathe('parlak', [[0.171, 1.29], [0.216, 1.37], [0.171, 1.45]], hose, {}, 28)
  // Köz tablası ve lüle.
  kit.lathe('metal', [[0, 2.15], [0.36, 2.15], [0.44, 2.2], [0.45, 2.225], [0.42, 2.22], [0.34, 2.18], [0, 2.18]], BRASS, {}, 40)
  kit.lathe('mat', [[0, 2.18], [0.1, 2.18], [0.1, 2.27], [0.2, 2.37], [0.235, 2.5], [0.22, 2.54], [0, 2.54]], (_x, y) => mix('#7a3418', '#c46a3a', (y - 2.18) / 0.32), {}, 28)
  kit.lathe('metal', [[0.225, 2.49], [0.23, 2.545], [0.2, 2.56], [0, 2.56]], '#d9dde0', {}, 28)
  for (const [x, z, turn] of [[-0.09, 0.05, 0.3], [0.08, 0.08, 1], [0.01, -0.1, 0.7]] as const) {
    kit.add('mat', cube(0.13, 0.02), (_x, y) => (y > 2.65 ? tint('#8d8580') : mix('#ff3d00', '#ffb347', (y - 2.55) / 0.1)), { at: [x, 2.62, z], turn: [0, turn, 0] })
  }

  // Marpuç borudan çıkar, tabana iner, gövdenin çevresini dolanır, ağızlığı bakana yakın biter.
  const coil: Point[] = Array.from({ length: 12 }, (_, i) => {
    const around = -0.35 - i * 0.36
    return [0.9 * Math.cos(around), 0.075 + Math.max(0, i - 9) * 0.05, 0.9 * Math.sin(around)]
  })
  const path: Point[] = [[0.18, 1.37, 0], [0.42, 1.42, -0.02], [0.68, 1.2, -0.08], [0.82, 0.72, -0.14], [0.9, 0.26, -0.2], ...coil]
  kit.tube('mat', path, 0.062, hose, { steps: 130 })
  // Marpucun sırma halkaları.
  for (let i = 0; i < 10; i++) {
    const around = -0.5 - i * 0.33
    kit.add('metal', new TorusGeometry(0.066, 0.011, 5, 14), BRASS, { at: [0.9 * Math.cos(around), 0.075, 0.9 * Math.sin(around)], turn: [0, -around, 0] })
  }
  const end = coil.at(-1)!
  const tip: Point = [end[0] + 0.5, 0.46, end[2] + 0.12]
  kit.tube('metal', [end, [end[0] + 0.15, end[1] + 0.06, end[2] + 0.07], [end[0] + 0.33, 0.34, end[2] + 0.11], tip], 0.045, BRASS, { steps: 14 })
  kit.add('mat', new IcosahedronGeometry(0.055, 2), '#2a1712', { at: tip })
  fruit(kit)
}
