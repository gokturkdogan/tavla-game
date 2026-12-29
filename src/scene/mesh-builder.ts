import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three'

export type Point = readonly [number, number, number]
type Spot = readonly [number, number]
/** `plan`: parçaya özel çizimin üstündeki yer, ikinci doku koordinatıdır. */
type Corner = { at: Point; normal: Point; uv: Spot; shade?: number; plan?: Spot }

/** Aynı malzemenin tüm parçalarını tek geometride toplar, böylece malzeme başına tek çizim çağrısı kalır. */
export class MeshBuilder {
  private positions: number[] = []
  private normals: number[] = []
  private uvs: number[] = []
  private plans: number[] = []
  private planned = false
  private shades: number[] = []
  private indices: number[] = []

  /** Çokgeni üçgen yelpazesi olarak ekler. Köşe sırası normale göre kendisi düzeltilir. */
  face(corners: readonly Corner[]): this {
    const start = this.positions.length / 3
    for (const { at, normal, uv, shade = 1, plan } of corners) {
      this.positions.push(...at)
      this.normals.push(...normal)
      this.uvs.push(...uv)
      this.plans.push(...plan ?? [0, 0])
      this.planned ||= plan !== undefined
      this.shades.push(shade, shade, shade)
    }
    const [a, b, c] = corners.map(corner => new Vector3(...corner.at)) as [Vector3, Vector3, Vector3]
    const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(new Vector3(...corners[0]!.normal)) >= 0
    for (let i = 1; i < corners.length - 1; i++) {
      this.indices.push(start, ...(facing ? [start + i, start + i + 1] : [start + i + 1, start + i]))
    }
    return this
  }

  /** Hazır bir three geometrisini yerine koyarak ekler ve kaynağını bırakır. Renk köşeye göre değişecekse işlev verilir. */
  add(geometry: BufferGeometry, matrix: Matrix4, tint: Point | ((x: number, y: number, z: number) => Point) = [1, 1, 1], plan?: (x: number, y: number, z: number) => Spot): this {
    const start = this.positions.length / 3
    geometry.applyMatrix4(matrix)
    const { position, normal, uv } = geometry.attributes
    this.positions.push(...position!.array)
    this.normals.push(...normal!.array)
    this.uvs.push(...uv!.array)
    this.planned ||= plan !== undefined
    for (let i = 0; i < position!.count; i++) {
      const at = [position!.getX(i), position!.getY(i), position!.getZ(i)] as const
      this.shades.push(...(typeof tint === 'function' ? tint(...at) : tint))
      this.plans.push(...plan?.(...at) ?? [0, 0])
    }
    const index = geometry.index?.array ?? Array.from({ length: position!.count }, (_, i) => i)
    for (const i of index) this.indices.push(start + i)
    geometry.dispose()
    return this
  }

  get empty(): boolean {
    return this.indices.length === 0
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    if (this.planned) geometry.setAttribute('uv1', new Float32BufferAttribute(this.plans, 2))
    geometry.setAttribute('color', new Float32BufferAttribute(this.shades, 3))
    geometry.setIndex(this.indices)
    return geometry
  }
}
