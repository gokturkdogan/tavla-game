import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three'

export type Point = readonly [number, number, number]
type Corner = { at: Point; normal: Point; uv: readonly [number, number]; shade?: number }

/** Aynı malzemenin tüm parçalarını tek geometride toplar, böylece malzeme başına tek çizim çağrısı kalır. */
export class MeshBuilder {
  private positions: number[] = []
  private normals: number[] = []
  private uvs: number[] = []
  private shades: number[] = []
  private indices: number[] = []

  /** Çokgeni üçgen yelpazesi olarak ekler. Köşe sırası normale göre kendisi düzeltilir. */
  face(corners: readonly Corner[]): this {
    const start = this.positions.length / 3
    for (const { at, normal, uv, shade = 1 } of corners) {
      this.positions.push(...at)
      this.normals.push(...normal)
      this.uvs.push(...uv)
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
  add(geometry: BufferGeometry, matrix: Matrix4, tint: Point | ((x: number, y: number, z: number) => Point) = [1, 1, 1]): this {
    const start = this.positions.length / 3
    geometry.applyMatrix4(matrix)
    const { position, normal, uv } = geometry.attributes
    this.positions.push(...position!.array)
    this.normals.push(...normal!.array)
    this.uvs.push(...uv!.array)
    for (let i = 0; i < position!.count; i++) this.shades.push(...(typeof tint === 'function' ? tint(position!.getX(i), position!.getY(i), position!.getZ(i)) : tint))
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
    geometry.setAttribute('color', new Float32BufferAttribute(this.shades, 3))
    geometry.setIndex(this.indices)
    return geometry
  }
}
