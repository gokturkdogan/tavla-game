import { InstancedMesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import type { Color as Side } from '@/game'
import type { CheckerSetId } from '@/shop'
import { CheckerLayer } from './checker-layer'
import { checkerLook } from './checker-look'
import { checkerSets } from './checker-sets'
import { CheckerTrailLayer } from './checker-trails'
import type { Placement, Placements } from './layout'
import { createStage, STAGE_X, type Show } from './shop-stage'
import { shadowTexture } from './textures'

const view = { eye: { x: STAGE_X, y: 8, z: 5.45 }, target: { x: STAGE_X, y: 0.15, z: -0.05 } }
/** İki hamle arası ve kutu açılınca ilk hamleden önceki bekleme. */
const [STEP_MS, LEAD_MS] = [430, 350]
const [SIDE, BACK, FRONT] = [1.42, -0.62, 0.62]

type Spot = readonly [x: number, z: number]
const home: Readonly<Record<Side, Spot>> = { A: [-SIDE, FRONT], B: [SIDE, FRONT] }
/** Önce açık, sonra koyu pul ortadaki boş yerleri dolaşıp evine döner. */
const tour: readonly (readonly [Side, Spot])[] = [
  ['A', [0, BACK]], ['A', [0, FRONT]], ['A', home.A],
  ['B', [0, BACK]], ['B', [0, FRONT]], ['B', home.B],
]

const put = ([x, z]: Spot, spot: number): Placement => ({ x: STAGE_X + x, y: 0, z, upright: false, spot })
/** Arkadaki pullar durur, öndekiler gezer. */
const place = (at: Readonly<Record<Side, Spot>>): Placements => ({
  checkers: { A: [put([-SIDE, BACK], 1), put(at.A, 2)], B: [put([SIDE, BACK], 3), put(at.B, 4)] }, badges: [],
})

/** Mağazadaki canlı hamleler: masadaki pul, uçuş ve iz. Açık takım solda, koyu takım sağda durur. */
export function createCheckerShow(canvas: HTMLCanvasElement, id: CheckerSetId): Show | null {
  return createStage(canvas, view, ({ scene, anisotropy, glow }) => {
    const looks = { A: checkerLook('A', id, { pearl: null, anisotropy, size: 512 }), B: checkerLook('B', id, { pearl: null, anisotropy, size: 512 }) }
    const mesh = (side: Side) => {
      const pulls = new InstancedMesh(looks[side].geometry, looks[side].material, 2)
      pulls.castShadow = pulls.receiveShadow = true
      return pulls
    }
    const meshes = { A: mesh('A'), B: mesh('B') }
    const soft = shadowTexture(0)
    const contacts = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#020807', map: soft, transparent: true, opacity: 0.75, depthWrite: false }), 4)
    scene.add(meshes.A, meshes.B, contacts)
    const trails = new CheckerTrailLayer(scene, glow)
    for (const side of ['A', 'B'] as const) trails.wear(side, checkerSets[id].trail)
    const pulls = new CheckerLayer(meshes, contacts, () => {}, trails)

    let at = home
    pulls.show(place(at), 0, 'kur')
    let queue: (typeof tour)[number][] = []
    /** Sıradaki hamlenin anı. Null, ilk karede belirlenir. */
    let next: number | null = null
    let lead = LEAD_MS
    return {
      play() {
        // Yarıda yeniden başlatılırsa gezen pul önce evine uçar.
        const away = (['A', 'B'] as const).filter(side => at[side] !== home[side])
        queue = [...away.map(side => [side, home[side]] as const), ...tour]
        next = null
      },
      update(now, camera) {
        next ??= now + lead
        // Sekme arkadayken biriken hamleler birden oynamaz, sıra kaldığı yerden sürer.
        if (queue.length > 0 && now >= next) {
          const [side, spot] = queue.shift()!
          at = { ...at, [side]: spot }
          pulls.show(place(at), now, 'uc')
          next = now + STEP_MS
          lead = 0
        }
        pulls.update(now)
        trails.update(now, camera)
        return queue.length > 0 || pulls.moving || trails.moving
      },
      owned: [looks.A, looks.B, meshes.A, meshes.B, contacts, contacts.geometry, contacts.material as MeshBasicMaterial, soft, trails],
    }
  })
}
