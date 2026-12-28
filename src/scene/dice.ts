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

/** Düz disk, normalleri çukur bir çanak gibi içe eğik. Işık altında oyulmuş benek görünür. */
function pipGeometry(): RingGeometry {
  const geometry = new RingGeometry(0, PIP, 18, 2)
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
  for (const [value, normal] of Object.entries(faceNormals)) {
    const face = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal)
    for (const [x, y] of spots[Number(value) as Die]) {
      const at = new Vector3(x * GAP, y * GAP, DIE_SIZE / 2 + 0.0015).applyQuaternion(face)
      builder.add(pipGeometry(), new Matrix4().compose(at, face, new Vector3(1, 1, 1)), tint(pip))
    }
  }
  return builder.build()
}

type Look = Record<Side, { geometry: BufferGeometry; material: Material }>
type Throw = { roll: Roll; start: [Quaternion, Quaternion]; at: number; seen: number }

/** İki zarın sahnedeki hali: yok, havada sonuç bekliyor, düşüyor veya duruyor. */
export class DiceLayer {
  private readonly meshes: [Mesh, Mesh]
  private waiting: number | null = null
  private thrown: Throw | null = null

  constructor(scene: Object3D, private readonly look: Look, private readonly touch: (contact: Contact) => void) {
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
    this.meshes.forEach((mesh, i) => {
      const { geometry, material } = this.look[colors[i as 0 | 1]]
      mesh.geometry = geometry
      mesh.material = material
      mesh.visible = true
    })
  }

  /** Sonuç gelene kadar zarları havada döndürür. */
  wait(colors: readonly [Side, Side], now: number) {
    this.clear()
    this.waiting = now
    this.dress(colors)
  }

  /** `uc` atar, `koy` aynı sonucu hareketsiz verir ve teması bildirir, `kur` eski atışı sessizce yerine koyar. */
  throw(roll: Roll, now: number, mode: 'uc' | 'koy' | 'kur') {
    const held = this.waiting === null ? 400 + (roll.id % 9) * 70 : now - this.waiting
    this.clear()
    this.dress(roll.colors)
    if (mode === 'uc') this.thrown = { roll, start: [tumble(0, held).rotation, tumble(1, held).rotation], at: now, seen: 0 }
    else {
      this.settle(roll)
      if (mode === 'koy') this.meshes.forEach(({ position }, i) => this.touch({ kind: 'die', strength: 0.8 - i * 0.25, x: position.x, delay: i * 90 }))
    }
  }

  clear() {
    this.waiting = this.thrown = null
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
