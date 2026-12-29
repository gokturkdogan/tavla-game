import { Color, Matrix4, Mesh, Quaternion, RingGeometry, Vector3, type BufferGeometry, type Material, type Object3D } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Color as Side, Dice, Die } from '@/game'
import { LATE_MS, type Contact } from './contact'
import { DIE_SIZE, faceNormals, impacts, restPoses, ROLL_MS, throwPose, tumble, variationOf, type DiePose } from './dice-motion'
import { MeshBuilder } from './mesh-builder'

/** Bir atış. `id` her atışta değişir. Açılışta her zar başka renktedir. */
export type Roll = { readonly id: number; readonly dice: Dice; readonly colors: readonly [Side, Side] }

const PIP = 0.056
const GAP = 0.155
const spots: Record<Die, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
}

/** Düz benek, normalleri çukur bir çanak gibi içe eğik. Işık altında oyulmuş görünür. */
export function pipGeometry(geometry: BufferGeometry = new RingGeometry(0, PIP, 18, 2)): BufferGeometry {
  const { position, normal } = geometry.attributes
  for (let i = 0; i < position!.count; i++) {
    const bent = new Vector3(-position!.getX(i) / PIP, -position!.getY(i) / PIP, 1.1).normalize()
    normal!.setXYZ(i, bent.x, bent.y, bent.z)
  }
  return geometry
}

export function dieGeometry(body: string, pip: string): BufferGeometry {
  const tint = (color: string) => new Color(color).toArray() as [number, number, number]
  const builder = new MeshBuilder()
  builder.add(new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, 0.1), new Matrix4(), tint(body))
  for (const place of pipPlaces()) builder.add(pipGeometry(), place, tint(pip))
  return builder.build()
}

/** 21 beneğin yüzlerdeki yerleri. */
export const pipPlaces = (): Matrix4[] => Object.entries(faceNormals).flatMap(([value, normal]) => {
  const face = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal)
  return spots[Number(value) as Die].map(([x, y]) =>
    new Matrix4().compose(new Vector3(x * GAP, y * GAP, DIE_SIZE / 2 + 0.0015).applyQuaternion(face), face, new Vector3(1, 1, 1)))
})

export type DieSkin = { readonly geometry: BufferGeometry; readonly material: Material | Material[] }
/** Zarın `elapsed` ms'deki duruşu. Atıştan önceki anlar için sayı eksi olabilir. */
export type Flight = (index: 0 | 1, elapsed: number) => DiePose
/** Zarın arkasında bıraktıkları. Hareketi değiştirmez, atışın bitişini geciktirmez. */
export type Trace = { wait: (colors: readonly [Side, Side], now: number, flight: Flight) => void; start: (roll: Roll, now: number, flight: Flight) => void; clear: () => void }
type Throw = { roll: Roll; start: [Quaternion, Quaternion]; at: number; seen: number }

/** İki zarın sahnedeki hali: yok, havada sonuç bekliyor, düşüyor veya duruyor. */
export class DiceLayer {
  private readonly meshes: [Mesh, Mesh]
  private waiting: number | null = null
  private thrown: Throw | null = null
  private worn: readonly [Side, Side] = ['A', 'B']
  private readonly look: Record<Side, DieSkin>

  constructor(scene: Object3D, look: Record<Side, DieSkin>, private readonly touch: (contact: Contact) => void, private readonly trace?: Trace) {
    this.look = { ...look }
    const die = () => {
      const mesh = new Mesh(look.A.geometry, look.A.material)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.visible = false
      scene.add(mesh)
      return mesh
    }
    this.meshes = [die(), die()]
  }

  get rolling(): boolean {
    return this.waiting !== null || this.thrown !== null
  }

  private place(index: 0 | 1, { position, rotation }: DiePose) {
    this.meshes[index].position.copy(position)
    this.meshes[index].quaternion.copy(rotation)
  }

  private dress(colors: readonly [Side, Side]) {
    this.worn = colors
    this.meshes.forEach((mesh, i) => {
      const { geometry, material } = this.look[colors[i as 0 | 1]]
      mesh.geometry = geometry
      mesh.material = material
      mesh.visible = true
    })
  }

  /** Bir tarafın zarını değiştirir. Masada duran zar da yerinde yenilenir. */
  wear(side: Side, skin: DieSkin) {
    this.look[side] = skin
    const shown = this.meshes.map(mesh => mesh.visible)
    this.dress(this.worn)
    this.meshes.forEach((mesh, i) => { mesh.visible = shown[i]! })
  }

  /** Sonuç gelene kadar zarları havada döndürür. */
  wait(colors: readonly [Side, Side], now: number) {
    this.clear()
    this.waiting = now
    this.dress(colors)
    this.trace?.wait(colors, now, (index, elapsed) => tumble(index, Math.max(0, elapsed)))
  }

  /** `uc` atar, `koy` aynı sonucu hareketsiz verir ve teması bildirir, `kur` eski atışı sessizce yerine koyar. */
  throw(roll: Roll, now: number, mode: 'uc' | 'koy' | 'kur') {
    const held = this.waiting === null ? 400 + (roll.id % 9) * 70 : now - this.waiting
    this.clear()
    this.dress(roll.colors)
    if (mode === 'uc') {
      const start: Throw['start'] = [tumble(0, held).rotation, tumble(1, held).rotation]
      this.thrown = { roll, start, at: now, seen: 0 }
      this.trace?.start(roll, now, (index, elapsed) => elapsed < 0
        ? tumble(index, Math.max(0, held + elapsed))
        : throwPose(index, roll.dice[index], start[index], elapsed, variationOf(roll.id, index)))
    } else {
      this.settle(roll)
      if (mode === 'koy') this.meshes.forEach(({ position }, i) => this.touch({ kind: 'die', strength: 0.8 - i * 0.25, x: position.x, delay: i * 90 }))
    }
  }

  clear() {
    this.waiting = this.thrown = null
    this.trace?.clear()
    for (const mesh of this.meshes) mesh.visible = false
  }

  private settle(roll: Roll) {
    this.thrown = null
    restPoses(roll.dice, roll.id).forEach((pose, i) => this.place(i as 0 | 1, pose))
  }

  update(now: number) {
    if (this.waiting !== null) {
      for (const i of [0, 1] as const) this.place(i, tumble(i, Math.max(0, now - this.waiting)))
      return
    }
    if (!this.thrown) return
    const { roll, start, at, seen } = this.thrown
    const elapsed = now - at
    this.thrown.seen = elapsed
    for (const i of [0, 1] as const) {
      // Seyrek karede üst üste binen çarpmalardan yalnız sonuncusu duyulur.
      const impact = impacts(i).findLast(({ at }) => at > seen && at <= elapsed)
      if (impact && elapsed - impact.at < LATE_MS) this.touch({ kind: 'die', strength: impact.strength, x: this.meshes[i].position.x })
    }
    if (elapsed >= ROLL_MS) return this.settle(roll)
    for (const i of [0, 1] as const) this.place(i, throwPose(i, roll.dice[i], start[i], elapsed, variationOf(roll.id, i)))
  }
}
