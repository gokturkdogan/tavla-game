import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion,
  RingGeometry, Shape, ShapeGeometry, Vector3, Matrix4, type Camera, type Object3D, type Texture,
} from 'three'
import type { Color as Side } from '@/game'
import type { Flight, Roll, Trace } from './dice'
import { DIE_SIZE, impacts, ROLL_MS } from './dice-motion'
import type { SparkShape, Trail } from './dice-sets'
import { spokes } from './drawn'
import { hash } from './noise'

// İz yalnız süstür: zarın önceden bilinen yolundan her an yeniden hesaplanır, durum biriktirmez ve atışı geciktirmez.

const SAMPLES = 26
/** İz zarın kaç katı uzağındaki köşeden çekilir. */
const CORNER = DIE_SIZE * 0.52
const RING_MS = 460
const FLOOR = 0.03
/** Kıvılcımların bu kadarı düşüşte, kalanı çarpmalarda doğar. */
const STREAM = 0.55

export type Spark = { readonly born: number; readonly die: 0 | 1; readonly from: Vector3; readonly speed: Vector3; readonly life: number; readonly size: number; readonly color: number; readonly spin: number }

/** Bir atışın bütün kıvılcımları. Aynı atışta hep aynıdır. */
export function sparksOf({ sparks }: Trail, dice: readonly (0 | 1)[], id: number, flight: Flight): Spark[] {
  return Array.from({ length: sparks.count }, (_, i) => {
    const chance = (salt: number) => hash(i, id % 9973, salt)
    const die = dice[i % dice.length]!
    const angle = chance(1) * 2 * Math.PI
    const streaming = i < sparks.count * STREAM
    const hits = impacts(die)
    const hit = hits[chance(2) < 0.68 ? 0 : 1]!
    const born = streaming ? i / (sparks.count * STREAM) * hits[2]!.at : hit.at
    const from = flight(die, born).position.clone()
    if (!streaming) from.y = FLOOR + 0.05
    const push = streaming ? 0.35 : sparks.burst * hit.strength * (0.45 + 0.75 * chance(3))
    return {
      born, die, from: from.add(new Vector3(Math.cos(angle), streaming ? chance(4) - 0.5 : 0, Math.sin(angle)).multiplyScalar(0.16)),
      speed: new Vector3(Math.cos(angle) * push, sparks.rise + (streaming ? 0 : sparks.burst * hit.strength * (0.3 + 0.7 * chance(4))), Math.sin(angle) * push),
      life: sparks.life * (0.65 + 0.35 * chance(5)), size: sparks.size * (0.6 + 0.4 * chance(6)), color: Math.floor(chance(7) * sparks.colors.length), spin: (chance(8) - 0.5) * 9,
    }
  })
}

/** Kıvılcımın o andaki yeri ve görünürlüğü. Ömrü dışında null. */
export function sparkAt({ born, from, speed, life }: Spark, elapsed: number): { position: Vector3; strength: number } | null {
  const age = elapsed - born
  if (age < 0 || age >= life) return null
  const seconds = age / 1000
  const drag = (1 - Math.exp(-3 * seconds)) / 3
  const position = from.clone().addScaledVector(speed, drag)
  // Yükselmeyen parçacık yavaşça iner ve keçede durur.
  position.y = Math.max(FLOOR, position.y - (speed.y > 1 ? 0.4 : 1.4) * seconds * seconds)
  const t = age / life
  return { position, strength: Math.min(1, age / 60) * (1 - t * t) }
}

/** Atış başlayınca son izin sönmesine kadar geçen süre. */
export const traceMs = ({ tail, sparks }: Trail): number => ROLL_MS + Math.max(tail, sparks.life, RING_MS)

const sparkGeometry: Readonly<Record<SparkShape, () => BufferGeometry>> = {
  isik: () => new PlaneGeometry(1, 1),
  yildiz: () => outline(spokes(4, 0.62, 0.13)),
  kar: () => outline(spokes(6, 0.52, 0.12)),
  yaprak: () => {
    const geometry = outline([[0, -0.5], [0.3, -0.2], [0.38, 0.15], [0.2, 0.45], [0, 0.38], [-0.2, 0.45], [-0.38, 0.15], [-0.3, -0.2]])
    const { position } = geometry.attributes
    for (let i = 0; i < position!.count; i++) position!.setZ(i, position!.getX(i) ** 2 * 1.4)
    return geometry
  },
}
function outline(points: readonly (readonly [number, number])[]) {
  const shape = new Shape()
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)))
  return new ShapeGeometry(shape)
}

/** Dış kenarı keskin, içe doğru sönen halka. */
function ringGeometry() {
  const geometry = new RingGeometry(0.64, 1, 48, 6).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  const shades = new Float32Array(position!.count * 3)
  for (let i = 0; i < position!.count; i++) {
    const r = Math.hypot(position!.getX(i), position!.getZ(i))
    shades.fill(r > 0.99 ? 0 : ((r - 0.64) / 0.3) ** 3, i * 3, i * 3 + 3)
  }
  geometry.setAttribute('color', new BufferAttribute(shades, 3))
  return geometry
}

const light = { transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false } as const

/** Bir tarafın izi: şeritler, kıvılcımlar ve halkalar. Her biri tek çizim çağrısıdır. */
class Effect {
  readonly meshes: readonly [Mesh, InstancedMesh, InstancedMesh]
  private sparks: Spark[] = []
  private readonly colors: Color[]
  private readonly ringColor: Color
  private readonly ends: [Color, Color][]
  private readonly solid: boolean

  constructor(readonly trail: Trail, glow: Texture) {
    const strips = trail.ribbons.length * 2
    const band = new BufferGeometry()
    for (const name of ['position', 'color']) band.setAttribute(name, new BufferAttribute(new Float32Array(strips * SAMPLES * 9), 3).setUsage(DynamicDrawUsage))
    const index: number[] = []
    for (let strip = 0; strip < strips; strip++) {
      for (let k = 0; k < SAMPLES - 1; k++) {
        for (const side of [0, 1]) {
          const a = (strip * SAMPLES + k) * 3 + side
          index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
        }
      }
    }
    band.setIndex(index)
    this.solid = trail.sparks.shape === 'yaprak'
    const sparkMaterial = this.solid
      ? new MeshBasicMaterial({ side: DoubleSide, toneMapped: false })
      : new MeshBasicMaterial({ ...light, side: DoubleSide, map: trail.sparks.shape === 'isik' ? glow : null })
    this.meshes = [
      new Mesh(band, new MeshBasicMaterial({ ...light, vertexColors: true, side: DoubleSide })),
      new InstancedMesh(sparkGeometry[trail.sparks.shape](), sparkMaterial, trail.sparks.count),
      new InstancedMesh(ringGeometry(), new MeshBasicMaterial({ ...light, vertexColors: true }), 4),
    ]
    for (const mesh of this.meshes) {
      mesh.frustumCulled = mesh.visible = false
      mesh.renderOrder = 4
      if (mesh instanceof InstancedMesh) {
        for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, none)
        mesh.setColorAt(0, black)
        mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      }
    }
    this.colors = trail.sparks.colors.map(color => new Color(color))
    this.ringColor = new Color(trail.ring)
    this.ends = trail.ribbons.map(({ from, to }) => [new Color(from), new Color(to)])
  }

  prepare(dice: readonly (0 | 1)[], id: number | null, flight: Flight) {
    this.sparks = id === null || dice.length === 0 ? [] : sparksOf(this.trail, dice, id, flight)
    for (const mesh of this.meshes) mesh.visible = dice.length > 0 && (id !== null || mesh === this.meshes[0])
  }

  update(dice: readonly (0 | 1)[], elapsed: number, flight: Flight, camera: Camera) {
    this.drawRibbons(dice, elapsed, flight, camera)
    const [, sparks, rings] = this.meshes
    if (!sparks.visible) return
    const [matrix, color, turn] = [new Matrix4(), new Color(), new Quaternion()]
    this.sparks.forEach((spark, i) => {
      const seen = sparkAt(spark, elapsed)
      if (!seen) return sparks.setMatrixAt(i, none)
      const angle = spark.spin * (elapsed - spark.born) / 1000
      if (this.solid) turn.setFromAxisAngle(tilted.set(Math.sin(i), 1, Math.cos(i)).normalize(), i + angle)
      else turn.copy(camera.quaternion).multiply(roll.setFromAxisAngle(forward, i + angle))
      sparks.setMatrixAt(i, matrix.compose(seen.position, turn, size.setScalar(spark.size * (this.solid ? Math.min(1, seen.strength * 1.6) : 0.55 + 0.45 * seen.strength))))
      sparks.setColorAt(i, this.solid ? this.colors[spark.color]! : color.copy(this.colors[spark.color]!).multiplyScalar(seen.strength))
    })
    dice.forEach((die, i) => impacts(die).slice(0, 2).forEach(({ at, strength }, hit) => {
      const t = (elapsed - at) / RING_MS
      const place = i * 2 + hit
      if (t < 0 || t >= 1) return rings.setMatrixAt(place, none)
      const { x, z } = flight(die, at).position
      const reach = 0.25 + (0.5 + 0.75 * strength) * (1 - (1 - t) ** 3)
      rings.setMatrixAt(place, matrix.makeScale(reach, 1, reach).setPosition(x, 0.014 + place * 0.001, z))
      rings.setColorAt(place, color.copy(this.ringColor).multiplyScalar(strength * (1 - t) ** 1.5))
    }))
    for (const mesh of [sparks, rings]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }

  private drawRibbons(dice: readonly (0 | 1)[], elapsed: number, flight: Flight, camera: Camera) {
    const { geometry } = this.meshes[0]
    const position = geometry.attributes.position as BufferAttribute
    const color = geometry.attributes.color as BufferAttribute
    ;(color.array as Float32Array).fill(0)
    const step = this.trail.tail / (SAMPLES - 1)
    dice.forEach((die, d) => {
      const poses = Array.from({ length: SAMPLES }, (_, k) => flight(die, elapsed - k * step))
      this.trail.ribbons.forEach(({ at, width, jag = 0 }, r) => {
        const strip = (d * this.trail.ribbons.length + r) * SAMPLES * 3
        const path = poses.map(({ position: center, rotation }) => new Vector3(at, at, at).multiplyScalar(CORNER).applyQuaternion(rotation).add(center))
        const points = path.map((place, k) => {
          const point = place.clone()
          if (jag && k > 0) {
            // Kıvılcım 45 ms'de bir yeniden kırılır.
            const beat = Math.floor(elapsed / 45)
            const kick = (salt: number) => (hash(k, beat + r * 31, salt) - 0.5) * 2 * jag * Math.min(1, k / 4)
            point.add(corner.set(kick(3), kick(5), kick(7)))
          }
          point.y = Math.max(FLOOR, point.y)
          return point
        })
        const [from, to] = this.ends[r]!
        points.forEach((point, k) => {
          const [ahead, behind] = [Math.max(0, k - 1), Math.min(SAMPLES - 1, k + 1)]
          const along = points[behind]!.clone().sub(points[ahead]!)
          // Zar durunca ona yetişen şerit söner.
          const moving = Math.min(1, path[behind]!.distanceTo(path[ahead]!) / 0.02)
          const t = k / (SAMPLES - 1)
          const across = along.cross(corner.copy(camera.position).sub(point)).normalize().multiplyScalar(width / 2 * (1 - 0.7 * t))
          for (const side of [-1, 0, 1]) {
            const i = strip + k * 3 + side + 1
            position.setXYZ(i, point.x + across.x * side, point.y + across.y * side, point.z + across.z * side)
          }
          shade.copy(from).lerp(to, t).multiplyScalar(moving * (1 - t) ** 1.4)
          color.setXYZ(strip + k * 3 + 1, shade.r, shade.g, shade.b)
        })
      })
    })
    position.needsUpdate = color.needsUpdate = true
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      ;(mesh.material as MeshBasicMaterial).dispose()
      if (mesh instanceof InstancedMesh) mesh.dispose()
    }
  }
}

const none = new Matrix4().makeScale(0, 0, 0)
const black = new Color(0, 0, 0)
const forward = new Vector3(0, 0, 1)
const [corner, size, tilted] = [new Vector3(), new Vector3(), new Vector3()]
const roll = new Quaternion()
const shade = new Color()

/** İki tarafın zar izleri. Takımı olmayan tarafın izi yoktur. */
export class TrailLayer implements Trace {
  private readonly effects: Record<Side, Effect | null> = { A: null, B: null }
  private run: { dice: Record<Side, (0 | 1)[]>; at: number; flight: Flight; until: number } | null = null

  /** `glow`: kıvılcımın yumuşak ışık lekesi. Çağıran bırakır. */
  constructor(private readonly parent: Object3D, private readonly glow: Texture) {}

  get moving(): boolean {
    return this.run !== null
  }

  wear(side: Side, trail: Trail | null) {
    if (this.effects[side]?.trail === trail) return
    this.effects[side]?.dispose()
    const effect = trail && new Effect(trail, this.glow)
    this.effects[side] = effect
    if (effect) this.parent.add(...effect.meshes)
    if (this.run) this.clear()
  }

  private begin(colors: readonly [Side, Side], now: number, flight: Flight, id: number | null) {
    const dice: Record<Side, (0 | 1)[]> = { A: [], B: [] }
    colors.forEach((side, i) => { if (this.effects[side]) dice[side].push(i as 0 | 1) })
    const worn = this.all.filter(([side]) => dice[side].length > 0)
    for (const [side, effect] of worn) effect.prepare(dice[side], id, flight)
    if (worn.length > 0) this.run = { dice, at: now, flight, until: id === null ? Infinity : now + Math.max(...worn.map(([, { trail }]) => traceMs(trail))) }
  }

  wait(colors: readonly [Side, Side], now: number, flight: Flight) {
    this.begin(colors, now, flight, null)
  }

  start({ colors, id }: Roll, now: number, flight: Flight) {
    this.begin(colors, now, flight, id)
  }

  clear() {
    this.run = null
    for (const [, effect] of this.all) for (const mesh of effect.meshes) mesh.visible = false
  }

  update(now: number, camera: Camera) {
    if (!this.run) return
    if (now >= this.run.until) return this.clear()
    const { dice, at, flight } = this.run
    for (const [side, effect] of this.all) if (dice[side].length > 0) effect.update(dice[side], now - at, flight, camera)
  }

  dispose() {
    for (const [, effect] of this.all) effect.dispose()
  }

  private get all(): [Side, Effect][] {
    return (['A', 'B'] as const).flatMap(side => (this.effects[side] ? [[side, this.effects[side]] as [Side, Effect]] : []))
  }
}
