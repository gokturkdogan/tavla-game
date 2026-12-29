import { InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { initialBoard, type Color as Side } from '@/game'
import type { BoardSetId, CheckerSetId } from '@/shop'
import { specialBoard } from './board-look'
import { circleCamera } from './camera'
import { CheckerLayer } from './checker-layer'
import { checkerLook } from './checker-look'
import { outer, placeCheckers, TABLE } from './layout'
import { createStage, type Show } from './shop-stage'
import { buildTable, type TableParts } from './table'
import { pearlTexture, shadowTexture } from './textures'

const TURN_MS = 2600
const middle = (outer.left + outer.right) / 2
/** Kamerayı her karede `circleCamera` yerleştirir, buradaki yer yalnız başlangıçtır. */
const view = {
  eye: { x: middle, y: 30, z: 20 }, target: { x: middle, y: 0, z: 0 },
  ground: { y: TABLE.bottom, size: 220 }, light: { x: middle, reach: 11 },
}
const settle = (t: number) => 1 - (1 - t) ** 3

/** Mağazadaki canlı tahta: oyuncunun kendi pullarıyla dizili masa, kamera çevresinde bir kez dolanıp oyundaki bakışta durur. */
export function createBoardShow(canvas: HTMLCanvasElement, id: BoardSetId, checkers: CheckerSetId | null): Show | null {
  return createStage(canvas, view, ({ scene, anisotropy, cloth, environment }) => {
    const board = specialBoard(id, { cloth, environment, anisotropy })
    const parts = Object.entries(buildTable()) as [keyof TableParts, TableParts[keyof TableParts]][]
    for (const [name, geometry] of parts) {
      const part = new Mesh(geometry, board.materials[name])
      part.castShadow = name === 'walnut'
      part.receiveShadow = true
      scene.add(part)
    }

    const pearl = pearlTexture(anisotropy)
    const placed = placeCheckers(initialBoard, 'A')
    const looks = { A: checkerLook('A', checkers, { pearl, anisotropy, size: 512 }), B: checkerLook('B', checkers, { pearl, anisotropy, size: 512 }) }
    const mesh = (side: Side) => {
      const pulls = new InstancedMesh(looks[side].geometry, looks[side].material, placed.checkers[side].length)
      pulls.castShadow = pulls.receiveShadow = true
      return pulls
    }
    const meshes = { A: mesh('A'), B: mesh('B') }
    const soft = shadowTexture(0)
    const shade = new MeshBasicMaterial({ color: '#020807', map: soft, transparent: true, opacity: 0.75, depthWrite: false })
    const contacts = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade, placed.checkers.A.length + placed.checkers.B.length)
    scene.add(meshes.A, meshes.B, contacts)
    const pulls = new CheckerLayer(meshes, contacts)
    pulls.show(placed, 0, 'kur')
    pulls.update(0)

    /** Dönüşün başladığı an. Null, ilk karede belirlenir. */
    let start: number | null = null
    return {
      play() {
        start = null
      },
      update(now, camera) {
        start ??= now
        const t = Math.min(1, (now - start) / TURN_MS)
        circleCamera(camera, canvas.clientWidth, canvas.clientHeight, settle(t))
        return t < 1
      },
      owned: [board, ...parts.map(([, geometry]) => geometry), pearl, looks.A, looks.B, meshes.A, meshes.B, contacts, contacts.geometry, shade, soft],
    }
  })
}
