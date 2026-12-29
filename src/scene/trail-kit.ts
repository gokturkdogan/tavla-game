import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OneFactor, PlaneGeometry, Quaternion,
  RingGeometry, Shape, ShapeGeometry, SrcAlphaFactor, Vector3, ZeroFactor, type Camera, type Texture,
} from 'three'
import { spokes } from './drawn'
import { hash } from './noise'

// Zar ve pul izinin ortak parçaları: ışık şeridi, kıvılcım ve halka. Her biri tek çizim çağrısıdır.

export type SparkShape = 'isik' | 'yaprak' | 'yildiz' | 'kar'

/** Taşın arkasından çekilen ışık şeridi. `at`: 0 taşın ortası, 1 ve -1 zarın karşılıklı iki köşesi, pulun iki yanı. */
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
  /** Yüzeye değince açılan halka. Pulun çevresindeki ışık da bu renktedir. */
  readonly ring: string
}

/** Bir şeritteki örnek sayısı. */
export const SAMPLES = 26
export const RING_MS = 460
export const FLOOR = 0.03

export const none = new Matrix4().makeScale(0, 0, 0)
const black = new Color(0, 0, 0)
const forward = new Vector3(0, 0, 1)
const [kick, size, tilted] = [new Vector3(), new Vector3(), new Vector3()]
const [turn, roll] = [new Quaternion(), new Quaternion()]
const [shade, matrix] = [new Color(), new Matrix4()]

export type Spark = { readonly born: number; readonly from: Vector3; readonly speed: Vector3; readonly life: number; readonly size: number; readonly color: number; readonly spin: number }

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

/** Yatık halka. `shadeAt` yarıçapa göre parlaklıktır. */
function ringGeometry(inner: number, outer: number, shadeAt: (r: number) => number) {
  const geometry = new RingGeometry(inner, outer, 48, 6).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  const shades = new Float32Array(position!.count * 3)
  for (let i = 0; i < position!.count; i++) shades.fill(shadeAt(Math.hypot(position!.getX(i), position!.getZ(i))), i * 3, i * 3 + 3)
  geometry.setAttribute('color', new BufferAttribute(shades, 3))
  return geometry
}
/** Dış kenarı keskin, içe doğru sönen halka. */
const waveGeometry = () => ringGeometry(0.64, 1, r => (r > 0.99 ? 0 : ((r - 0.64) / 0.3) ** 3))
/** Yarıçapı 1 olan taşın kenarından dışa doğru sönen ışık. */
const haloGeometry = () => ringGeometry(0.9, 1.75, r => Math.max(0, Math.min(1, (1.75 - r) / 0.75)) ** 2.2)

/** Işık yalnız eklenir, tuvalin saydamlığı değişmez. Yoksa masanın dışına taşan izin sönük yeri sayfayı karartır. */
const light = {
  transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  depthWrite: false, toneMapped: false,
} as const

function hidden<T extends Mesh>(mesh: T): T {
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 4
  if (mesh instanceof InstancedMesh) {
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, none)
    mesh.setColorAt(0, black)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  }
  return mesh
}
const uploaded = (mesh: InstancedMesh) => { mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true }

/** Sahneye takılan ve bırakılan tek çizim. */
abstract class Part<T extends Mesh> {
  constructor(readonly mesh: T) {}

  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    ;(this.mesh.material as MeshBasicMaterial).dispose()
    if (this.mesh instanceof InstancedMesh) this.mesh.dispose()
  }
}

/** Kameraya dönük ışık şeritleri. `runs` aynı anda çizilen yol sayısıdır. */
export class RibbonPart extends Part<Mesh> {
  private readonly ends: readonly (readonly [Color, Color])[]

  constructor(private readonly ribbons: readonly Ribbon[], runs: number) {
    const strips = ribbons.length * runs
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
    super(hidden(new Mesh(band, new MeshBasicMaterial({ ...light, vertexColors: true, side: DoubleSide }))))
    this.ends = ribbons.map(({ from, to }) => [new Color(from), new Color(to)] as const)
  }

  /** Bir sonraki çizimden önce bütün şeritleri siler. */
  clear() {
    for (const name of ['position', 'color']) {
      const attribute = this.mesh.geometry.attributes[name] as BufferAttribute
      ;(attribute.array as Float32Array).fill(0)
      attribute.needsUpdate = true
    }
  }

  /** `pathOf` şeridin taşın üstündeki ucundan geriye doğru SAMPLES nokta verir. */
  draw(run: number, elapsed: number, camera: Camera, pathOf: (at: Ribbon['at']) => readonly Vector3[]) {
    const position = this.mesh.geometry.attributes.position as BufferAttribute
    const color = this.mesh.geometry.attributes.color as BufferAttribute
    this.ribbons.forEach(({ at, width, jag = 0 }, r) => {
      const strip = (run * this.ribbons.length + r) * SAMPLES * 3
      const path = pathOf(at)
      const points = path.map((place, k) => {
        const point = place.clone()
        if (jag && k > 0) {
          // Kıvılcım 45 ms'de bir yeniden kırılır.
          const beat = Math.floor(elapsed / 45)
          const push = (salt: number) => (hash(k, beat + r * 31, salt) - 0.5) * 2 * jag * Math.min(1, k / 4)
          point.add(kick.set(push(3), push(5), push(7)))
        }
        point.y = Math.max(FLOOR, point.y)
        return point
      })
      const [from, to] = this.ends[r]!
      points.forEach((point, k) => {
        const [ahead, behind] = [Math.max(0, k - 1), Math.min(SAMPLES - 1, k + 1)]
        const along = points[behind]!.clone().sub(points[ahead]!)
        // Taş durunca ona yetişen şerit söner.
        const moving = Math.min(1, path[behind]!.distanceTo(path[ahead]!) / 0.02)
        const t = k / (SAMPLES - 1)
        const across = along.cross(kick.copy(camera.position).sub(point)).normalize().multiplyScalar(width / 2 * (1 - 0.7 * t))
        for (const side of [-1, 0, 1]) {
          const i = strip + k * 3 + side + 1
          position.setXYZ(i, point.x + across.x * side, point.y + across.y * side, point.z + across.z * side)
        }
        shade.copy(from).lerp(to, t).multiplyScalar(moving * (1 - t) ** 1.4)
        color.setXYZ(strip + k * 3 + 1, shade.r, shade.g, shade.b)
      })
    })
  }
}

export class SparkPart extends Part<InstancedMesh> {
  private readonly colors: readonly Color[]
  private readonly solid: boolean

  /** `glow`: kıvılcımın yumuşak ışık lekesi. Çağıran bırakır. */
  constructor({ shape, colors }: Trail['sparks'], room: number, glow: Texture) {
    const solid = shape === 'yaprak'
    const material = solid
      ? new MeshBasicMaterial({ side: DoubleSide, toneMapped: false })
      : new MeshBasicMaterial({ ...light, side: DoubleSide, map: shape === 'isik' ? glow : null })
    super(hidden(new InstancedMesh(sparkGeometry[shape](), material, room)))
    this.solid = solid
    this.colors = colors.map(color => new Color(color))
  }

  draw(sparks: readonly Spark[], elapsed: number, camera: Camera) {
    this.mesh.count = sparks.length
    sparks.forEach((spark, i) => {
      const seen = sparkAt(spark, elapsed)
      if (!seen) return this.mesh.setMatrixAt(i, none)
      const angle = spark.spin * (elapsed - spark.born) / 1000
      if (this.solid) turn.setFromAxisAngle(tilted.set(Math.sin(i), 1, Math.cos(i)).normalize(), i + angle)
      else turn.copy(camera.quaternion).multiply(roll.setFromAxisAngle(forward, i + angle))
      this.mesh.setMatrixAt(i, matrix.compose(seen.position, turn, size.setScalar(spark.size * (this.solid ? Math.min(1, seen.strength * 1.6) : 0.55 + 0.45 * seen.strength))))
      this.mesh.setColorAt(i, this.solid ? this.colors[spark.color]! : shade.copy(this.colors[spark.color]!).multiplyScalar(seen.strength))
    })
    uploaded(this.mesh)
  }
}

/** Çarpma dalgası veya taşın çevresindeki ışık. */
export class RingPart extends Part<InstancedMesh> {
  private readonly color: Color

  constructor(color: string, room: number, shape: 'dalga' | 'hale') {
    super(hidden(new InstancedMesh(shape === 'dalga' ? waveGeometry() : haloGeometry(), new MeshBasicMaterial({ ...light, vertexColors: true }), room)))
    this.color = new Color(color)
  }

  /** `strength` 0 ise yer boş kalır. */
  put(place: number, at: Matrix4, strength: number) {
    this.mesh.setMatrixAt(place, strength > 0 ? at : none)
    if (strength > 0) this.mesh.setColorAt(place, shade.copy(this.color).multiplyScalar(strength))
    uploaded(this.mesh)
  }
}

/** `from` yarıçapından `spread` kadar açılan dalganın `t` anındaki (0–1) hali, `strength` çarpmanın şiddetidir. */
export const waveAt = (t: number, strength: number, from: number, spread: number): { reach: number; light: number } =>
  t < 0 || t >= 1 ? { reach: 0, light: 0 } : { reach: from + spread * (1 - (1 - t) ** 3), light: strength * (1 - t) ** 1.5 }
