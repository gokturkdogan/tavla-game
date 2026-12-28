import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { outer, TABLE } from './layout'

export type View = 'capraz' | 'dik'
/** CSS pikseli. `insets` çentik ve arayüzün kapladığı, masanın girmeyeceği kenarlardır. */
export type Frame = {
  width: number
  height: number
  insets: { top: number; right: number; bottom: number; left: number }
}

/** Kısa kenarın yarı görüş açısı. Küçük tutulur, uzak pullar fazla ufalmaz. */
const HALF_ANGLE = 13

/** Kasanın köşeleri ve üç katlı yığın ile sayı rozetinin çıkabildiği en yüksek noktalar. */
const extent: readonly Vector3[] = [
  ...[TABLE.bottom, TABLE.rimTop].flatMap(y =>
    [outer.left, outer.right].flatMap(x => [-outer.depth, outer.depth].map(z => new Vector3(x, y, z)))),
  ...[-TABLE.wingEnd, TABLE.trayEnd].flatMap(x => [-1, 1].map(side => new Vector3(x, 1.1, side * TABLE.halfDepth))),
]

/** Dikeyde sapma azalır ve bakış dikleşir, böylece tahta genişliğe yayılır. */
export function angles(aspect: number, view: View): { azimuth: number; elevation: number } {
  if (view === 'dik') return { azimuth: 0, elevation: 80 }
  const wide = MathUtils.smoothstep(aspect, 0.8, 1.25)
  return { azimuth: MathUtils.lerp(2.5, 14, wide), elevation: MathUtils.lerp(66, 55, wide) }
}

/**
 * Kamerayı masanın gerçek köşe izdüşümleri boş alana tam sığacak en yakın yere koyar.
 * Kamera ekseninde her köşe için sınırlar doğrusaldır, bu yüzden arama gerekmez.
 */
export function frameCamera(camera: PerspectiveCamera, { width, height, insets }: Frame, view: View): void {
  const free = { x: Math.max(1, width - insets.left - insets.right), y: Math.max(1, height - insets.top - insets.bottom) }
  const { azimuth, elevation } = angles(free.x / free.y, view)
  const direction = new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(90 - elevation), MathUtils.degToRad(azimuth))

  const shortHalf = Math.tan(MathUtils.degToRad(HALF_ANGLE))
  const tan = { x: shortHalf * Math.max(1, width / height), y: shortHalf * Math.max(1, height / width) }
  camera.fov = 2 * MathUtils.radToDeg(Math.atan(tan.y))
  camera.aspect = width / height
  camera.position.copy(direction)
  camera.lookAt(0, 0, 0)

  const inverse = camera.quaternion.clone().invert()
  const points = extent.map(point => point.clone().applyQuaternion(inverse))
  const range = (axis: 'x' | 'y', low: number, high: number) => {
    const min = Math.min(...points.map(point => point[axis] + low * point.z))
    const max = Math.max(...points.map(point => point[axis] + high * point.z))
    return { distance: (max - min) / (high - low), center: (distance: number) => (max - high * distance + min - low * distance) / 2 }
  }
  const x = range('x', tan.x * (2 * insets.left / width - 1), tan.x * (1 - 2 * insets.right / width))
  const y = range('y', tan.y * (2 * insets.bottom / height - 1), tan.y * (1 - 2 * insets.top / height))
  const distance = Math.max(x.distance, y.distance)
  camera.position.set(x.center(distance), y.center(distance), distance).applyQuaternion(camera.quaternion)

  const depths = points.map(point => distance - point.z)
  camera.near = Math.max(0.1, Math.min(...depths) - 2)
  camera.far = Math.max(...depths) + 12
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

/** Sahne noktasının canvas içindeki CSS piksel konumu. */
export function toPixels(camera: PerspectiveCamera, frame: Pick<Frame, 'width' | 'height'>, x: number, y: number, z: number) {
  const point = new Vector3(x, y, z).project(camera)
  return { x: (point.x + 1) / 2 * frame.width, y: (1 - point.y) / 2 * frame.height }
}
