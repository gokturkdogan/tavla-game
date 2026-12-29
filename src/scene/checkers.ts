import { BufferAttribute, Color, LatheGeometry, Matrix4, Quaternion, Vector2, Vector3 } from 'three'
import { CHECKER, type Placement } from './layout'

const { radius: R, height: H } = CHECKER
type Tone = 'body' | 'ring' | 'edge'
type Ring = { r: number; y: number; tone?: Tone }

const arc = (center: [number, number], radius: number, from: number, to: number, count: number): Ring[] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + (to - from) * i / count
    return { r: center[0] + radius * Math.cos(angle), y: center[1] + radius * Math.sin(angle) }
  })
const foot = (): Ring[] => [{ r: 0, y: 0.004 }, { r: R - 0.08, y: 0 }, ...arc([R - 0.06, 0.06], 0.06, -Math.PI / 2, 0, 4)]

/** Alt yüzden üst ortaya kesit: yuvarlak kenar, oyuk halka ve hafif çukur göbek. */
const plain = (): Ring[] => [
  ...foot(),
  // Omuzdaki dar şerit, koyu pulda pirinç kontur olur.
  ...arc([R - 0.09, H - 0.09], 0.09, 0, Math.PI / 2, 9).map((point, i) => (i >= 3 && i <= 6 ? { ...point, tone: 'edge' as const } : point)),
  { r: 0.325, y: H },
  { r: 0.315, y: H - 0.006, tone: 'ring' }, { r: 0.305, y: H - 0.024, tone: 'ring' },
  { r: 0.28, y: H - 0.024, tone: 'ring' }, { r: 0.27, y: H - 0.008, tone: 'ring' },
  { r: 0.255, y: H - 0.004 }, { r: 0.2, y: H - 0.007 }, { r: 0.12, y: H - 0.011 }, { r: 0, y: H - 0.013 },
]
/** Oymalı pul: dar bir kenarın içinde düz göbek. Desen göbeğe ve kenara dokuyla işlenir. */
const medallion = (): Ring[] => [
  ...foot(),
  ...arc([R - 0.075, H - 0.075], 0.075, 0, Math.PI / 2, 8),
  { r: 0.35, y: H }, { r: 0.342, y: H - 0.004 }, { r: 0.336, y: H - 0.018 }, { r: 0.328, y: H - 0.022 }, { r: 0.16, y: H - 0.022 }, { r: 0, y: H - 0.022 },
]

/** Gövde, halka ve kenar rengi köşelerde, desen üstten izdüşümde taşınır. */
function turned(points: readonly Ring[], palette: Record<Tone, string>): LatheGeometry {
  const geometry = new LatheGeometry(points.map(({ r, y }) => new Vector2(r, y)), 56)
  const { position } = geometry.attributes
  const uv = geometry.attributes.uv as BufferAttribute
  const tones = { body: new Color(palette.body), ring: new Color(palette.ring), edge: new Color(palette.edge) }
  const colors = new Float32Array(position!.count * 3)
  for (let i = 0; i < position!.count; i++) {
    uv.setXY(i, 0.5 + position!.getX(i) / (2 * R), 0.5 + position!.getZ(i) / (2 * R))
    tones[points[i % points.length]!.tone ?? 'body'].toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

export const checkerGeometry = (palette: Record<Tone, string>) => turned(plain(), palette)
export const carvedGeometry = () => turned(medallion(), { body: '#fff', ring: '#fff', edge: '#fff' })

const axis = { y: new Vector3(0, 1, 0), x: new Vector3(1, 0, 0) }
const one = new Vector3(1, 1, 1)
const lay = new Quaternion().setFromAxisAngle(axis.x, Math.PI / 2)

export type CheckerPose = { position: Vector3; rotation: Quaternion }

/** Pulun duruşu. Dönüşü yerinden türer, sedef deseni her pulda farklı ama yerinde duran pulda sabittir. */
export function checkerPose({ x, y, z, upright }: Placement): CheckerPose {
  const noise = Math.sin(x * 12.9898 + z * 78.233 + y * 37.719) * 43758.5453
  const spin = new Quaternion().setFromAxisAngle(axis.y, (noise - Math.floor(noise)) * 2 * Math.PI)
  return upright
    ? { position: new Vector3(x, y + R, z - H / 2), rotation: lay.clone().multiply(spin) }
    : { position: new Vector3(x, y, z), rotation: spin }
}

export const poseMatrix = ({ position, rotation }: CheckerPose): Matrix4 => new Matrix4().compose(position, rotation, one)
export const checkerMatrix = (placement: Placement): Matrix4 => poseMatrix(checkerPose(placement))

/** Yüzeye değen pulun altındaki yumuşak kararma. Üst katlarda gerekmez. */
export function contactMatrix({ x, y, z, upright }: Placement): Matrix4 {
  const [width, depth] = upright ? [2.1 * R, H * 1.6] : [2.9 * R, 2.9 * R]
  return new Matrix4().makeScale(width, 1, depth).setPosition(x + (upright ? 0 : 0.03), y + 0.004, z + (upright ? 0 : 0.03))
}
