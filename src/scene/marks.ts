import { Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, RingGeometry, Shape, ShapeGeometry, type BufferGeometry, type Object3D } from 'three'
import { CHECKER, TABLE, type Placement, type Spot } from './layout'
import { MeshBuilder } from './mesh-builder'

export type MarkKind = 'move' | 'hit' | 'off'
/** Oynayan rengin seçebileceği pullar ve seçili pulun gidebileceği yerler. */
export type Marks = {
  readonly sources: readonly Spot[]
  readonly selected: Spot | null
  readonly targets: readonly { readonly spot: Spot; readonly kind: MarkKind }[]
}
export const noMarks: Marks = { sources: [], selected: null, targets: [] }

const { radius: R, height: H } = CHECKER
const GOLD = '#ffcf52'
const EMBER = '#ff7d4f'
const INK = '#0b1f20'
const flat = () => new Matrix4().makeRotationX(-Math.PI / 2)
const tint = (color: string) => new Color(color).toArray() as [number, number, number]
const lifted = (y: number) => flat().setPosition(0, y, 0)

/** Koyu alt halka, işareti açık pulda da koyu keçede de okunur tutar. */
const ring = (builder: MeshBuilder, inner: number, outer: number, color: string) => builder
  .add(new RingGeometry(Math.max(0, inner - 0.045), outer + 0.045, 44), lifted(0), tint(INK))
  .add(new RingGeometry(inner, outer, 44), lifted(0.004), tint(color))

const sourceMark = () => ring(new MeshBuilder(), R - 0.01, R + 0.07, GOLD).build()
/** Boş veya kendi hanesi: halka ve ortasında nokta. */
const moveMark = () => ring(ring(new MeshBuilder(), R - 0.11, R - 0.02, GOLD), 0, 0.12, GOLD).build()
/** Kırma: kesik halka yerine merkeze bakan dört sivri uç. */
function hitMark() {
  const builder = ring(new MeshBuilder(), R - 0.06, R + 0.02, EMBER)
  for (let i = 0; i < 4; i++) {
    const wedge = (size: number) => new ShapeGeometry(new Shape().moveTo(0.06, 0).lineTo(R - 0.08, size).lineTo(R - 0.08, -size).closePath())
    const turn = new Matrix4().makeRotationY(Math.PI / 4 + i * Math.PI / 2)
    builder.add(wedge(0.15), turn.clone().multiply(lifted(0.002)), tint(INK)).add(wedge(0.11), turn.clone().multiply(lifted(0.006)), tint(EMBER))
  }
  return builder.build()
}
/** Toplama: cebin çevresinde çerçeve ve pulların dizildiği kenara bakan oklar. */
function offMark() {
  const builder = new MeshBuilder()
  const [w, d] = [(TABLE.trayEnd - TABLE.trayStart) / 2 - 0.03, TABLE.halfDepth / 2 - 0.1]
  const frame = (grow: number) => {
    const shape = new Shape().moveTo(-w - grow, -d - grow).lineTo(w + grow, -d - grow).lineTo(w + grow, d + grow).lineTo(-w - grow, d + grow).closePath()
    const inner = 0.07 - grow
    shape.holes.push(new Shape().moveTo(-w + inner, -d + inner).lineTo(-w + inner, d - inner).lineTo(w - inner, d - inner).lineTo(w - inner, -d + inner).closePath())
    return new ShapeGeometry(shape)
  }
  builder.add(frame(0.025), lifted(0), tint(INK)).add(frame(0), lifted(0.004), tint(GOLD))
  for (const z of [-1.2, -0.7]) {
    const arrow = (size: number) => new ShapeGeometry(new Shape().moveTo(-size, size * 0.6).lineTo(0, -size * 0.6).lineTo(size, size * 0.6).lineTo(0, size * 0.05).closePath())
    builder.add(arrow(0.36), lifted(0.002).setPosition(0, 0.002, z), tint(INK)).add(arrow(0.29), lifted(0.006).setPosition(0, 0.006, z), tint(GOLD))
  }
  return builder.build()
}

const LIMIT = 16

/** Seçim ve hedef işaretleri. Anlam renkle birlikte biçimle verilir. */
export class MarkLayer {
  private readonly meshes: Record<'source' | MarkKind, InstancedMesh>
  readonly resources: { dispose: () => void }[]

  constructor(scene: Object3D) {
    const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide })
    const layer = (geometry: BufferGeometry) => {
      const mesh = new InstancedMesh(geometry, material, LIMIT)
      mesh.frustumCulled = false
      mesh.count = 0
      scene.add(mesh)
      return mesh
    }
    this.meshes = { source: layer(sourceMark()), move: layer(moveMark()), hit: layer(hitMark()), off: layer(offMark()) }
    this.resources = [material, ...Object.values(this.meshes).flatMap(mesh => [mesh, mesh.geometry])]
  }

  private put(kind: keyof MarkLayer['meshes'], x: number, y: number, z: number, scale = 1, mirror = 1) {
    const mesh = this.meshes[kind]
    if (mesh.count === LIMIT) return
    mesh.setMatrixAt(mesh.count++, new Matrix4().makeScale(scale, 1, scale * mirror).setPosition(x, y, z))
    mesh.instanceMatrix.needsUpdate = true
  }

  /** `top` yerin üst pulunu, `land` gelecek pulun oturacağı yeri verir. `away` elde taşınan puldur, halkası boş kalan yerine iner. */
  show({ sources, selected, targets }: Marks, hover: Spot | null, away: Placement | null, top: (spot: Spot) => Placement | null, land: (spot: Spot) => Placement) {
    for (const mesh of Object.values(this.meshes)) mesh.count = 0
    for (const spot of sources) {
      const at = top(spot)
      if (at) this.put('source', at.x, at.y + (at === away ? 0.012 : H + (spot === selected ? 0.2 : 0.006)), at.z)
    }
    for (const { spot, kind } of targets) {
      const { x, y, z } = land(spot)
      const scale = spot === hover ? 1.18 : 1
      if (kind === 'off') this.put('off', x, TABLE.rimTop + 0.03, Math.sign(z) * TABLE.halfDepth / 2, 1, Math.sign(z))
      else this.put(kind, x, y + (kind === 'hit' ? H + 0.012 : 0.012), z, scale)
    }
  }
}
