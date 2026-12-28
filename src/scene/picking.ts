import { BoxGeometry, CylinderGeometry, Mesh, Raycaster, Vector2, type Intersection, type PerspectiveCamera } from 'three'
import { colors, relative, type Color } from '@/game'
import { checkerMatrix } from './checkers'
import { CHECKER, slotAxis, TABLE, type Placement, type Placements, type Spot } from './layout'

type Zone = { mesh: Mesh; spot: (viewer: Color) => Spot }

/** Şerit hanenin ucundan çerçevenin dışına kadar uzar, kenara yakın dokunuş da sayılır. */
const INNER = 0.45
const OUTER = TABLE.halfDepth + TABLE.rim

/**
 * Ekran noktasını fiziksel yere çevirir. Görünen pullar ve görünmez 24 hane, iki bar, iki cep alanı ışınla sınanır.
 * WebGL gerektirmez.
 */
export function createPicker() {
  const ray = new Raycaster()
  const checker = new Mesh(new CylinderGeometry(CHECKER.radius, CHECKER.radius, CHECKER.height, 20).translate(0, CHECKER.height / 2, 0))
  checker.matrixAutoUpdate = false

  const zone = (x0: number, x1: number, side: 1 | -1, inner: number, height: number, spot: Zone['spot']): Zone => {
    const mesh = new Mesh(new BoxGeometry(x1 - x0, 0.02, OUTER - inner))
    mesh.position.set((x0 + x1) / 2, height, side * (inner + OUTER) / 2)
    mesh.updateMatrixWorld()
    return { mesh, spot }
  }
  const sides = [1, -1] as const
  const owner = (viewer: Color, side: 1 | -1): Color => (side === 1 ? viewer : viewer === 'A' ? 'B' : 'A')
  const zones: Zone[] = [
    ...Array.from({ length: 24 }, (_, i) => {
      const { x, side } = slotAxis(i + 1)
      return zone(x - 0.5, x + 0.5, side, INNER, 0, viewer => relative(viewer, i + 1))
    }),
    ...sides.map(side => zone(-TABLE.wingStart, TABLE.wingStart, side, 0, TABLE.rimTop, viewer => `bar${owner(viewer, side)}`)),
    ...sides.map(side => zone(TABLE.trayStart, TABLE.trayEnd + TABLE.rim, side, 0, 0, viewer => `off${owner(viewer, side)}`)),
  ]

  return {
    /** `x` ve `y` canvas içindeki -1..1 koordinatlarıdır. `ignore` sürüklenen puldur. */
    pick(camera: PerspectiveCamera, x: number, y: number, placed: Placements, viewer: Color, ignore: Placement | null = null): Spot | null {
      ray.setFromCamera(new Vector2(x, y), camera)
      let nearest: { distance: number; spot: Spot } | null = null
      const consider = (hits: Intersection[], spot: Spot) => {
        const distance = hits[0]?.distance
        if (distance !== undefined && (!nearest || distance < nearest.distance)) nearest = { distance, spot }
      }
      for (const { mesh, spot } of zones) consider(ray.intersectObject(mesh), spot(viewer))
      for (const color of colors) {
        for (const placement of placed.checkers[color]) {
          if (placement === ignore) continue
          checker.matrixWorld.copy(checkerMatrix(placement))
          consider(ray.intersectObject(checker), placement.spot)
        }
      }
      return (nearest as { spot: Spot } | null)?.spot ?? null
    },
    dispose() {
      checker.geometry.dispose()
      for (const { mesh } of zones) mesh.geometry.dispose()
    },
  }
}
