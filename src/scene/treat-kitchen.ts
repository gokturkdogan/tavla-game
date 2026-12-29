import { BoxGeometry, CircleGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry, type BufferGeometry } from 'three'
import type { Point } from './mesh-builder'
import { hash } from './noise'
import { cube, mix, place, plate, spoon, tint, wedge, type Kit, type Place } from './treat-kit'

// Dükkânın ikinci tepsisi: soğuk ve sıcak içecekler, sokak lezzetleri ve tatlılar.

/** Köpüklü ayran, dövme bakır maşrapada. */
export function ayran(kit: Kit) {
  kit.lathe('parlak', [[0, 0], [0.8, 0], [0.84, 0.03], [0.82, 0.07], [0, 0.07]], (x, _y, z) => tint(Math.hypot(x, z) > 0.7 ? '#d3b98f' : '#2f6f73'), {}, 48)
  const at: Place = { at: [0, 0.07, 0] }
  const hammered = (x: number, y: number, z: number) => mix('#a4512a', '#e79a66', 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 18) * Math.sin(y * 24))
  kit.lathe('metal', [[0, 0], [0.42, 0], [0.45, 0.04], [0.52, 0.3], [0.54, 0.62], [0.49, 0.95], [0.5, 1.12], [0.55, 1.2], [0.53, 1.22], [0.46, 1.12], [0.45, 0.95], [0, 0.94]], hammered, at, 54)
  kit.tube('metal', [[0.48, 1.05, 0], [0.8, 1.08, 0], [0.88, 0.74, 0], [0.72, 0.42, 0], [0.52, 0.4, 0]], 0.05, '#d98a58')
  // Köpük ağzı aşar, kabarcıkları görünür.
  kit.ball('mat', 0.47, '#fffdf6', { at: [0, 1.17, 0], size: [1, 0.42, 1] }, 26)
  for (let i = 0; i < 46; i++) {
    const r = 0.43 * Math.sqrt((i + 0.5) / 46)
    kit.ball('mat', 0.05 + 0.045 * hash(i, 1, 21), i % 4 ? '#ffffff' : '#f1ece0', { at: [r * Math.cos(i * 2.4), 1.35 - 0.42 * r * r - 0.02, r * Math.sin(i * 2.4)] }, 8)
  }
  for (const turn of [0.5, 2.4, 4.3]) kit.ball('mat', 0.14, '#3f9a45', { at: [0.1 * Math.cos(turn), 1.42, 0.1 * Math.sin(turn)], turn: [0, -turn, 0.35], size: [1.15, 0.16, 0.6] }, 10)
}

/** Kapağı yeni açılmış portakallı gazoz. */
export function gazoz(kit: Kit) {
  kit.lathe('mat', [[0, 0], [0.62, 0], [0.64, 0.03], [0.62, 0.06], [0, 0.06]], (x, _y, z) => mix('#e9dcc2', '#c33a35', Math.hypot(x, z) > 0.5 ? 1 : 0), {}, 40)
  const at: Place = { at: [0, 0.06, 0] }
  const wall = [[0.33, 0.03], [0.36, 0.1], [0.36, 0.86], [0.33, 1.02], [0.2, 1.3], [0.135, 1.5], [0.13, 1.82], [0.155, 1.84], [0.155, 1.9]] as const
  kit.lathe('cam', [[0, 0], [0.3, 0], ...wall, [0.11, 1.9], ...[...wall].reverse().slice(2).map(([r, y]) => [r - 0.03, y + 0.01] as const)], '#ffffff', at, 32)
  kit.lathe('parlak', [[0, 0.05], [0.31, 0.05], [0.325, 0.12], [0.325, 0.86], [0.3, 1], [0.17, 1.28], [0.115, 1.46], [0, 1.46]], (_x, y) => mix('#e8620c', '#ffa62e', y / 1.4), at, 32)
  // Etiket.
  kit.lathe('mat', [[0.364, 0.34], [0.366, 0.36], [0.366, 0.76], [0.364, 0.78]], (x, y, z) => tint(Math.abs(y - 0.62) > 0.17 ? '#1f5a9c' : Math.sin(Math.atan2(z, x) * 7) > 0.5 ? '#ffd23f' : '#fff7e2'), at, 42)
  kit.add('parlak', new CylinderGeometry(0.035, 0.035, 1.5, 10, 12), (_x, y) => tint(Math.floor(y * 7) % 2 ? '#ffffff' : '#d8344a'), { at: [0.05, 1.45, 0], turn: [0, 0, -0.09] })
  // Tırtıklı kapak.
  kit.lathe('metal', [[0, 0.02], [0.13, 0.02], [0.165, 0.05], [0.17, 0.1], [0.12, 0.13], [0, 0.135]], '#d23b34', { at: [0.72, 0, 0.42], turn: [0.12, 0, 0.1] }, 21)
}

function chestnut(kit: Kit, at: Point, turn: Point, size: number) {
  const matrix = place({ at, turn, size })
  const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
  kit.add('parlak', move(new SphereGeometry(0.2, 18, 12).scale(1.08, 0.78, 0.95)), '#5a2812')
  kit.add('mat', move(new SphereGeometry(0.15, 14, 8).scale(1.05, 0.4, 0.95).translate(0, -0.11, 0)), '#c79b6a')
  // Çizilen kabuğun altından içi görünür.
  for (const angle of [0.78, -0.78]) kit.add('mat', move(new BoxGeometry(0.2, 0.035, 0.05).translate(0, 0.146, 0).rotateY(angle)), '#f4dca6')
}

/** Kese kâğıdında közlenmiş kestane. */
export function kestane(kit: Kit) {
  plate(kit, 1, '#46362c', '#c98a4b')
  const paper = (x: number, y: number, z: number) => mix('#b98a55', '#e4c08c', 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 14 + y * 3) * 0.7)
  kit.lathe('mat', [[0, 0.08], [0.42, 0.08], [0.46, 0.12], [0.58, 0.62], [0.64, 0.7], [0.62, 0.74], [0.55, 0.66], [0.44, 0.3], [0, 0.28]], paper, { at: [-0.12, 0, -0.14] }, 28)
  for (let i = 0; i < 12; i++) {
    const r = 0.42 * Math.sqrt((i + 0.3) / 12)
    chestnut(kit, [-0.12 + r * Math.cos(i * 2.4), 0.62 + 0.2 * (1 - r / 0.42) + 0.04 * hash(i, 2, 31), -0.14 + r * Math.sin(i * 2.4)], [hash(i, 3, 31) * 0.8 - 0.4, i * 1.7, hash(i, 4, 31) * 0.8 - 0.4], 0.92)
  }
  chestnut(kit, [0.55, 0.24, 0.46], [0.1, 0.5, 0], 1)
  chestnut(kit, [0.18, 0.24, 0.68], [-0.1, 2.2, 0.1], 0.95)
  chestnut(kit, [0.72, 0.23, 0.02], [0, 1.2, -0.1], 0.9)
}

/** Tarçınlı salep, çinili kupada. */
export function salep(kit: Kit) {
  plate(kit, 0.98, '#f7efe0', '#9a5a2c')
  const at: Place = { at: [0, 0.06, 0] }
  const tile = (x: number, y: number, z: number) => {
    const wave = Math.sin(Math.atan2(z, x) * 10) * 0.07
    return tint(y > 0.36 + wave && y < 0.44 + wave ? '#c4372f' : y > 0.66 - wave && y < 0.74 - wave ? '#1f7f8c' : '#fdf8ec')
  }
  kit.lathe('parlak', [[0, 0], [0.38, 0], [0.43, 0.05], [0.48, 0.2], ...Array.from({ length: 22 }, (_, i) => [0.5 + 0.012 * Math.sin(i / 7), 0.24 + i * 0.033] as const), [0.52, 1], [0.49, 1.01], [0.465, 0.95], [0.45, 0.4], [0, 0.3]], tile, at, 60)
  kit.tube('parlak', [[0.5, 0.86, 0], [0.8, 0.86, 0], [0.86, 0.6, 0], [0.76, 0.36, 0], [0.5, 0.36, 0]], 0.055, '#fdf8ec')
  kit.lathe('mat', [[0.47, 0.93], [0.4, 0.955], [0.3, 0.965], [0.2, 0.968], [0.1, 0.97], [0, 0.97]], (x, _y, z) => mix('#a85a24', '#fff6e2', (Math.hypot(x, z) - 0.02) / 0.3), at)
  for (let i = 0; i < 40; i++) {
    const r = 0.32 * Math.sqrt(hash(i, 1, 41))
    kit.add('mat', new IcosahedronGeometry(0.014, 0), '#8a4318', { at: [r * Math.cos(i * 2.4), 1.033, r * Math.sin(i * 2.4)] })
  }
  for (const [x, z, turn] of [[-0.58, 0.4, 0.75], [-0.42, 0.56, 0.68]] as const) {
    kit.add('mat', new CylinderGeometry(0.055, 0.055, 0.62, 12).rotateZ(Math.PI / 2), (_x, _y, end) => mix('#7b3d17', '#a9632f', 0.5 + 0.5 * Math.sin(end * 60)), { at: [x + 0.06, 0.19, z], turn: [0, turn, 0] })
  }
}

/** Limonlu midye dolma. */
export function midye(kit: Kit) {
  plate(kit, 1.04, '#eef3f2', '#1c4f6b')
  const mussel = (matrix: ReturnType<typeof place>) => {
    const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
    // Kabuk bir ucunda sivrilen yarım damladır.
    const drop = (width: number, height: number, from: number, sweep: number) => {
      const geometry = new SphereGeometry(1, 22, 10, 0, Math.PI * 2, from, sweep)
      const { position } = geometry.attributes
      for (let i = 0; i < position!.count; i++) {
        const x = position!.getX(i)
        position!.setXYZ(i, x * 0.34, position!.getY(i) * height, position!.getZ(i) * width * (0.72 + 0.38 * x - 0.28 * x * x))
      }
      geometry.computeVertexNormals()
      return geometry
    }
    kit.add('parlak', move(drop(0.23, 0.16, Math.PI / 2, Math.PI / 2)), (x, _y, z) => mix('#0e1420', '#39415c', 0.5 + 0.5 * Math.sin((x + z) * 46)))
    kit.add('mat', move(drop(0.2, 0.09, 0, Math.PI / 2)), (x, _y, z) => mix('#d98a35', '#f7c777', hash(Math.round(x * 55), Math.round(z * 55), 5)))
    for (let k = 0; k < 9; k++) {
      kit.add('mat', move(new IcosahedronGeometry(0.03, 0).scale(1.6, 0.8, 0.8).rotateY(k * 1.3).translate(-0.16 + 0.34 * hash(k, 1, 51), 0.085, (hash(k, 2, 51) - 0.5) * 0.2)), k % 4 === 0 ? '#2c1a10' : '#fbe3ac')
    }
  }
  for (let i = 0; i < 6; i++) {
    const around = i * Math.PI / 3 + 0.35
    mussel(place({ at: [0.6 * Math.cos(around), 0.27, 0.6 * Math.sin(around)], turn: [0, -around, 0.16], size: 1.02 }))
  }
  // Ortadaki limon dilimleri.
  for (let i = 0; i < 2; i++) {
    const matrix = place({ at: [i ? 0.08 : -0.06, 0.12, i ? 0.1 : -0.09], turn: [0, i * 2.7, 0] })
    const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
    kit.add('parlak', move(new SphereGeometry(0.24, 18, 12, 0, Math.PI).scale(1, 0.72, 0.8).translate(0, 0.16, 0)), '#f2c81f')
    kit.add('parlak', move(new CircleGeometry(0.235, 22).scale(1, 0.72, 1).rotateY(Math.PI).translate(0, 0.16, -0.002)), '#fdf2a6')
  }
}

/** Portakal, çilek, kivi ve üzüm tabağı. */
export function meyve(kit: Kit) {
  plate(kit, 1.04, '#244c43', '#e6c06a')
  const wheel = (radius: number, depth: number) => new CylinderGeometry(radius, radius, depth, 30)
  const slice = (at: Point, turn: Point, radius: number, rind: string, flesh: string, segment: string, count: number) => {
    const matrix = place({ at, turn })
    const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
    kit.add('parlak', move(wheel(radius, 0.07)), rind).add('parlak', move(wheel(radius * 0.9, 0.078)), flesh)
    for (let i = 0; i < count; i++) {
      kit.add('parlak', move(new CircleGeometry(radius * 0.8, 4, i * 2 * Math.PI / count + 0.06, 2 * Math.PI / count - 0.12).rotateX(-Math.PI / 2).translate(0, 0.0405, 0)), segment)
    }
  }
  for (let i = 0; i < 4; i++) slice([-0.52 + i * 0.13, 0.27 + i * 0.03, -0.42 - i * 0.07], [0.35, 0, 0.42], 0.31, '#f08312', '#ffe3b0', '#ff9d28', 8)
  for (const [x, z, y] of [[0.5, 0.52, 0.17], [0.72, 0.24, 0.2], [0.42, 0.27, 0.22]] as const) {
    slice([x, y, z], [0.12, x * 4, -0.12], 0.21, '#7a5a30', '#a9d255', '#6fae2c', 10)
    kit.add('mat', new CylinderGeometry(0.05, 0.05, 0.085, 14), '#f2f3d2', { at: [x, y, z], turn: [0.12, x * 4, -0.12] })
  }
  const berry = (at: Point, turn: Point) => {
    const matrix = place({ at, turn, size: 0.95 })
    const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
    kit.lathe('parlak', [[0, 0], [0.07, 0.03], [0.16, 0.16], [0.18, 0.27], [0.13, 0.35], [0, 0.36]], '#d8202f', { at, turn, size: 0.95 }, 18)
    for (let k = 0; k < 14; k++) {
      const y = 0.09 + 0.2 * (k / 14)
      const r = 0.045 + 0.62 * Math.min(y, 0.215)
      kit.add('mat', move(new IcosahedronGeometry(0.013, 0).translate(r * Math.cos(k * 2.4), y, r * Math.sin(k * 2.4))), '#ffe08a')
    }
    for (let k = 0; k < 5; k++) kit.add('mat', move(new SphereGeometry(0.075, 8, 5).scale(1.2, 0.18, 0.5).translate(0.08, 0.37, 0).rotateY(k * 1.257)), '#4c9a3c')
  }
  berry([-0.55, 0.12, 0.34], [0.25, 0, 0.35])
  berry([-0.24, 0.12, 0.55], [0.5, 0, -0.1])
  berry([-0.68, 0.14, 0.02], [-0.1, 0, 0.45])
  for (let i = 0; i < 17; i++) {
    const layer = i < 9 ? 0 : i < 15 ? 1 : 2
    const around = i * (layer === 0 ? 0.7 : 1.05)
    const r = [0.27, 0.16, 0.05][layer]!
    kit.ball('parlak', 0.12, (_x, y) => mix('#3b1560', '#8d4bc4', (y - 0.12) / 0.5), { at: [0.42 + r * Math.cos(around), 0.24 + layer * 0.16, -0.3 + r * Math.sin(around)] }, 12)
  }
  kit.tube('mat', [[0.42, 0.66, -0.3], [0.45, 0.8, -0.34], [0.56, 0.86, -0.36]], 0.02, '#6b7a2c', { steps: 6 })
}

/** Çilekli yaş pasta dilimi. */
export function pasta(kit: Kit) {
  plate(kit, 1.03, '#fdeef2', '#d2577a')
  const matrix = place({ at: [0.62, 0.1, 0.36], turn: [0, Math.PI - 0.52, 0] })
  const move = (geometry: BufferGeometry, y = 0) => geometry.translate(0, y, 0).applyMatrix4(matrix)
  const angle = 0.86
  const layers = [['#8a4a26', 0.19], ['#fff4e4', 0.075], ['#8a4a26', 0.19], ['#f6a3b8', 0.075], ['#8a4a26', 0.19], ['#fff7ec', 0.12]] as const
  let y = 0
  for (const [color, height] of layers) {
    kit.add('mat', move(wedge(0, 1.3, angle, height), y), (x, _y, z) => mix(color, '#2a120a', color === '#8a4a26' ? 0.24 * hash(Math.round(x * 30), Math.round(z * 30), 9) : 0))
    y += height
  }
  // Arka yüz ve kenardaki krema.
  kit.add('mat', move(wedge(1.3, 1.36, angle, y)), '#fff7ec')
  for (let i = 0; i < 5; i++) {
    const turn = -angle / 2 + 0.09 + i * (angle - 0.18) / 4
    kit.add('mat', move(new SphereGeometry(0.1, 12, 8).scale(1, 0.85, 1).translate(1.22 * Math.cos(turn), y + 0.05, -1.22 * Math.sin(turn))), i % 2 ? '#ffd9e3' : '#ffffff')
  }
  kit.add('mat', move(new SphereGeometry(0.17, 16, 10).scale(1, 0.55, 1).translate(0.72, y + 0.04, 0)), '#ffffff')
  kit.add('parlak', move(new SphereGeometry(0.16, 16, 12).scale(0.95, 1.25, 0.95).translate(0.72, y + 0.24, 0)), '#d8202f')
  for (let k = 0; k < 5; k++) kit.add('mat', move(new SphereGeometry(0.07, 8, 5).scale(1.2, 0.2, 0.5).translate(0.07, 0, 0).rotateY(k * 1.257).translate(0.72, 0, 0), y + 0.43), '#4c9a3c')
  for (let k = 0; k < 9; k++) {
    kit.add('mat', move(new BoxGeometry(0.09, 0.02, 0.02).rotateY(k * 1.9).translate(0.3 + 0.75 * hash(k, 1, 61), 0, (hash(k, 2, 61) - 0.5) * 0.4), y + 0.012), ['#d2577a', '#5fb0a5', '#f0b93a'][k % 3]!)
  }
  spoon(kit, { at: [-0.62, 0.17, 0.5], turn: [0, 0.35, 0] })
}

/** Bakır tavada kaymaklı künefe. */
export function kunefe(kit: Kit) {
  kit.lathe('metal', [[0, 0], [0.8, 0], [0.86, 0.04], [0.98, 0.24], [1.02, 0.27], [1.0, 0.3], [0.94, 0.27], [0.83, 0.09], [0, 0.08]], '#cf7f4a', {}, 56)
  kit.lathe('mat', [[0, 0.08], [0.84, 0.08], [0.89, 0.24], [0.86, 0.33], [0.7, 0.35], [0, 0.36]], (x, _y, z) => mix('#c9701c', '#f0a53a', hash(Math.round(x * 24), Math.round(z * 24), 3)), {}, 48)
  // Tel kadayıf: üst yüzde dolanan ince teller.
  for (let i = 0; i < 74; i++) {
    const [r, around, turn] = [0.76 * Math.sqrt(hash(i, 1, 71)), i * 2.4, hash(i, 2, 71) * 3.14]
    const [x, z] = [r * Math.cos(around), r * Math.sin(around)]
    const [dx, dz] = [0.14 * Math.cos(turn), 0.14 * Math.sin(turn)]
    kit.tube('mat', [[x - dx, 0.35, z - dz], [x + dz * 0.35, 0.395, z - dx * 0.35], [x + dx, 0.35, z + dz]], 0.014, i % 3 ? '#e8952c' : '#ffc262', { steps: 5 })
  }
  const pistachio = (count: number, from: number, to: number) => {
    for (let i = 0; i < count; i++) {
      const r = from + (to - from) * Math.sqrt(hash(i, 3, 71))
      kit.add('mat', new IcosahedronGeometry(0.034, 0), i % 3 ? '#6f9a2f' : '#a5c955', { at: [r * Math.cos(i * 2.4), 0.4, r * Math.sin(i * 2.4)], turn: [i, i, 0] })
    }
  }
  pistachio(58, 0.3, 0.62)
  // Üstünde bir parça kaymak.
  kit.ball('mat', 0.26, '#fffaf0', { at: [0, 0.44, 0], size: [1.05, 0.5, 0.9] }, 20)
  kit.add('mat', cube(0.16, 0.05), '#fffdf8', { at: [0.05, 0.57, 0.02], turn: [0.2, 0.6, 0.1], size: [1.4, 0.6, 1] })
  for (let i = 0; i < 9; i++) kit.add('mat', new IcosahedronGeometry(0.028, 0), '#7fa83a', { at: [0.12 * Math.cos(i * 2.4) + 0.02, 0.63, 0.1 * Math.sin(i * 2.4)], turn: [i, 0, i] })
}
