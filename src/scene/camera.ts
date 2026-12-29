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
const SHORT_HALF = Math.tan(MathUtils.degToRad(13))

/** Kasanın köşeleri ve üç katlı yığın ile sayı rozetinin çıkabildiği en yüksek noktalar. */
const extent: readonly Vector3[] = [
  ...[TABLE.bottom, TABLE.rimTop].flatMap(y =>
    [outer.left, outer.right].flatMap(x => [-outer.depth, outer.depth].map(z => new Vector3(x, y, z)))),
  ...[-TABLE.wingEnd, TABLE.trayEnd].flatMap(x => [-1, 1].map(side => new Vector3(x, 1.1, side * TABLE.halfDepth))),
]

type Angles = { azimuth: number; elevation: number }

/** Dikeyde sapma azalır ve bakış dikleşir, böylece tahta genişliğe yayılır. */
export function angles(aspect: number, view: View): Angles {
  if (view === 'dik') return { azimuth: 0, elevation: 80 }
  const wide = MathUtils.smoothstep(aspect, 0.8, 1.25)
  return { azimuth: MathUtils.lerp(2.5, 14, wide), elevation: MathUtils.lerp(66, 55, wide) }
}

/**
 * Kamerayı masanın gerçek köşe izdüşümleri boş alana tam sığacak en yakın yere koyar.
 * Kamera ekseninde her köşe için sınırlar doğrusaldır, bu yüzden arama gerekmez.
 * `extra` kadraja giren diğer köşelerdir. Kameranın masaya uzaklığını döndürür, küçük olan masayı büyük gösterir.
 */
export function frameCamera(camera: PerspectiveCamera, frame: Frame, view: View, extra: readonly Vector3[] = []): number {
  return placeCamera(camera, frame, anglesOf(frame, view), extra)
}

function anglesOf({ width, height, insets }: Frame, view: View): Angles {
  return angles(Math.max(1, width - insets.left - insets.right) / Math.max(1, height - insets.top - insets.bottom), view)
}

/** Lobideki masa görselinin sınırları, canvas içindeki CSS pikseli. */
export type PictureBox = { left: number; top: number; width: number; height: number }
/** Görsel çekilirken masanın çevresinde kalan boşluğun genişliğe oranı, önizlemenin `.bare` payıyla aynıdır. */
const PICTURE_PAD = 0.05

/**
 * Görseldeki masadan oyun kadrajına süzülme. `progress` 0 iken masa görselin üstüne oturur, 1 iken kendi yerindedir.
 * Her ara karede kadraj yeniden kurulur, masa hiçbir anda ekranın dışına kaymaz.
 */
export function glideCamera(camera: PerspectiveCamera, frame: Frame, view: View, from: PictureBox, progress: number, extra: readonly Vector3[] = []): void {
  const mix = (a: number, b: number) => MathUtils.lerp(a, b, progress)
  const pad = from.width * PICTURE_PAD
  const goal = anglesOf(frame, view)
  const start = angles(from.width / from.height, 'capraz')
  const insets = {
    top: mix(from.top + pad, frame.insets.top), left: mix(from.left + pad, frame.insets.left),
    right: mix(frame.width - from.left - from.width + pad, frame.insets.right),
    bottom: mix(frame.height - from.top - from.height + pad, frame.insets.bottom),
  }
  placeCamera(camera, { ...frame, insets },
    { azimuth: mix(start.azimuth, goal.azimuth), elevation: mix(start.elevation, goal.elevation) },
    extra,
    // Görselin kendi merceği: ekseni görselin ortasında, açısı görselin boyuna göredir. Eşitlenmezse masa çift görünür.
    {
      slope: mix(2 * SHORT_HALF / from.height, lensOf(frame).slope),
      x: mix(from.left + from.width / 2, frame.width / 2), y: mix(from.top + from.height / 2, frame.height / 2),
    })
}

/** Dükkân kutusundaki bakış: alçak bir köşeden masanın çevresini dolanıp yükselir, `progress` 1 iken oyundaki çapraz bakışa oturur. */
export function circleCamera(camera: PerspectiveCamera, width: number, height: number, progress: number): void {
  const pad = width * 0.03
  const frame = { width, height, insets: { top: pad, right: pad, bottom: pad, left: pad } }
  const goal = anglesOf(frame, 'capraz')
  placeCamera(camera, frame, { azimuth: MathUtils.lerp(-52, goal.azimuth, progress), elevation: MathUtils.lerp(24, goal.elevation, progress) }, [])
  // Alçak bakışta keçe uzağa kadar görünür, kesilmez.
  camera.far = 200
  camera.updateProjectionMatrix()
}

/** Bakış ekseninin canvas'taki pikseli ve piksel başına eğim. */
type Lens = { slope: number; x: number; y: number }
const lensOf = ({ width, height }: Pick<Frame, 'width' | 'height'>): Lens =>
  ({ slope: 2 * SHORT_HALF / Math.min(width, height), x: width / 2, y: height / 2 })

function placeCamera(camera: PerspectiveCamera, { width, height, insets }: Frame, { azimuth, elevation }: Angles, extra: readonly Vector3[], lens = lensOf({ width, height })): number {
  const direction = new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(90 - elevation), MathUtils.degToRad(azimuth))

  camera.fov = 2 * MathUtils.radToDeg(Math.atan(lens.slope * height / 2))
  camera.aspect = width / height
  if (lens.x === width / 2 && lens.y === height / 2) camera.clearViewOffset()
  else camera.setViewOffset(width, height, width / 2 - lens.x, height / 2 - lens.y, width, height)
  camera.position.copy(direction)
  camera.lookAt(0, 0, 0)

  const inverse = camera.quaternion.clone().invert()
  const points = [...extent, ...extra].map(point => point.clone().applyQuaternion(inverse))
  const range = (axis: 'x' | 'y', low: number, high: number) => {
    const min = Math.min(...points.map(point => point[axis] + low * point.z))
    const max = Math.max(...points.map(point => point[axis] + high * point.z))
    return { distance: (max - min) / (high - low), center: (distance: number) => (max - high * distance + min - low * distance) / 2 }
  }
  const x = range('x', lens.slope * (insets.left - lens.x), lens.slope * (width - insets.right - lens.x))
  const y = range('y', lens.slope * (lens.y - height + insets.bottom), lens.slope * (lens.y - insets.top))
  const distance = Math.max(x.distance, y.distance)
  camera.position.set(x.center(distance), y.center(distance), distance).applyQuaternion(camera.quaternion)

  const depths = points.map(point => distance - point.z)
  // Yukarıdan inen ikram ve yükselen kazanç kameraya masadan yakındır, kesilmez.
  camera.near = Math.max(0.1, Math.min(...depths) - 12)
  camera.far = Math.max(...depths) + 12
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return distance
}

/** Sahne noktasının canvas içindeki CSS piksel konumu. */
export function toPixels(camera: PerspectiveCamera, frame: Pick<Frame, 'width' | 'height'>, x: number, y: number, z: number) {
  const point = new Vector3(x, y, z).project(camera)
  return { x: (point.x + 1) / 2 * frame.width, y: (1 - point.y) / 2 * frame.height }
}
