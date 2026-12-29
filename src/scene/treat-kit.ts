import {
  CatmullRomCurve3, Color, CustomBlending, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, MaxEquation, MeshPhysicalMaterial, MeshStandardMaterial,
  OneFactor, Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { MeshBuilder, type Point } from './mesh-builder'

// İkram modellerinin ortak gereçleri: malzemeler, kesit ve boru gövdeler, tabak, kaşık, dilim.

/** Malzeme başına tek çizim çağrısı: yiyecek ve sıvı yüzü, sır, metal, cam. */
export const finishes = ['mat', 'parlak', 'metal', 'cam'] as const
export type Finish = (typeof finishes)[number]
export type TreatParts = Partial<Record<Finish, BufferGeometry>>

export function treatMaterials(): Record<Finish, Material> {
  return {
    mat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    parlak: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
    metal: new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.26, envMapIntensity: 1.25 }),
    // Cam kendi rengini değil yalnız parıltısını ekler, içindeki sıvı canlı kalır. Tuvalin saydamlığı da korunur, arkadaki sayfa kararmaz.
    cam: new MeshStandardMaterial({
      color: '#1b2628', vertexColors: true, transparent: true, opacity: 0.14, roughness: 0.05, envMapIntensity: 2.6, depthWrite: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendEquationAlpha: MaxEquation, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
    }),
  }
}

export const tint = (color: string) => new Color(color).toArray() as [number, number, number]
export const mix = (from: string, to: string, t: number): Point => new Color(from).lerp(new Color(to), Math.min(1, Math.max(0, t))).toArray() as [number, number, number]
export type Place = { at?: Point; turn?: Point; size?: number | Point }
export const place = ({ at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place = {}) => new Matrix4().compose(
  new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size),
)
export type Paint = string | ((x: number, y: number, z: number) => Point)

export class Kit {
  private readonly builders = new Map<Finish, MeshBuilder>()

  add(finish: Finish, geometry: BufferGeometry, paint: Paint, at?: Place): this {
    const builder = this.builders.get(finish) ?? new MeshBuilder()
    this.builders.set(finish, builder)
    builder.add(geometry, place(at), typeof paint === 'string' ? tint(paint) : paint)
    return this
  }

  /** Kesit alt ortadan başlar, dış yüzden çıkıp içeri döner. */
  lathe(finish: Finish, points: readonly (readonly [r: number, y: number])[], paint: Paint, at?: Place, segments = 40): this {
    return this.add(finish, new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments), paint, at)
  }

  tube(finish: Finish, points: readonly Point[], radius: number, paint: Paint, { closed = false, steps = 24, at }: { closed?: boolean; steps?: number; at?: Place } = {}): this {
    const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)), closed)
    return this.add(finish, new TubeGeometry(curve, steps, radius, 8, closed), paint, at)
  }

  ball(finish: Finish, radius: number, paint: Paint, at?: Place, detail = 12): this {
    return this.add(finish, new SphereGeometry(radius, detail, Math.max(6, Math.round(detail * 0.66))), paint, at)
  }

  build(): TreatParts {
    return Object.fromEntries([...this.builders].map(([finish, builder]) => [finish, builder.build()]))
  }
}

/** Kenarı kalkık tabak. Kenar çizgisi ayrı renktedir. */
export function plate(kit: Kit, radius: number, body: string, line: string, at: Place = {}) {
  const r = radius
  kit.lathe('parlak', [[0, 0], [r * 0.55, 0], [r * 0.6, 0.03], [r * 0.97, 0.13], [r, 0.155], [r * 0.985, 0.175], [r * 0.95, 0.165], [r * 0.62, 0.075], [r * 0.56, 0.065], [0, 0.06]],
    (x, y, z) => { const d = Math.hypot(x - (at.at?.[0] ?? 0), z - (at.at?.[2] ?? 0)) / r; return tint(d > 0.8 && d < 0.93 && y > 0.09 ? line : body) }, at, 56)
  // Kenardaki şerit yalnız iki kesit noktası arasında kalmasın diye ayrı, ince bir halkadır.
  kit.add('parlak', new TorusGeometry(r * 0.86, 0.022, 6, 56), line, { ...at, at: [at.at?.[0] ?? 0, (at.at?.[1] ?? 0) + 0.142, at.at?.[2] ?? 0], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.5] })
}

export function spoon(kit: Kit, at: Place) {
  const matrix = place(at)
  const move = (geometry: BufferGeometry) => geometry.applyMatrix4(matrix)
  kit.add('metal', move(new SphereGeometry(0.13, 14, 8).scale(1.45, 0.28, 0.95)), '#e8e2d4')
  kit.add('metal', move(new TubeGeometry(new CatmullRomCurve3([new Vector3(0.15, 0.01, 0), new Vector3(0.45, 0.07, 0), new Vector3(0.95, 0.05, 0)]), 12, 0.028, 6)), '#e8e2d4')
  kit.add('metal', move(new SphereGeometry(0.05, 10, 6).scale(1.5, 0.6, 1).translate(0.97, 0.05, 0)), '#e8e2d4')
}

export const cube = (size: number, radius = 0.03) => new RoundedBoxGeometry(size, size, size, 2, radius)

/** Ortası `inner`, dışı `outer` yarıçaplı dilim. Yatık durur, kalınlığı yukarı doğrudur. */
export function wedge(inner: number, outer: number, angle: number, height: number): BufferGeometry {
  const shape = new Shape()
  if (inner === 0) shape.moveTo(0, 0).lineTo(outer * Math.cos(angle / 2), -outer * Math.sin(angle / 2))
  else shape.absarc(0, 0, inner, angle / 2, -angle / 2, true)
  shape.absarc(0, 0, outer, -angle / 2, angle / 2, false)
  shape.closePath()
  return new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2)
}
