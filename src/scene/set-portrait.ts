import { InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Object3D } from 'three'
import { colors } from '@/game'
import type { BoardSetId, CheckerSetId, DiceSetId } from '@/shop'
import { specialBoard } from './board-look'
import { checkerLook } from './checker-look'
import { faceUp, DIE_SIZE } from './dice-motion'
import { dieLook } from './die-look'
import { CHECKER, outer, TABLE } from './layout'
import type { Studio } from './studio'
import { buildTable, type TableParts } from './table'
import { feltTextures, pearlTexture } from './textures'

const { radius: R, height: H } = CHECKER

/** Pul takımının küçük resmi: açık ve koyu yüz yan yana, arkalarında birer pul daha. */
export function drawCheckers(studio: Studio, canvas: HTMLCanvasElement, id: CheckerSetId | null) {
  const pearl = pearlTexture(studio.anisotropy)
  const looks = colors.map(side => checkerLook(side, id, { pearl, anisotropy: studio.anisotropy, size: 512 }))
  const objects: Object3D[] = looks.map(({ geometry, material }, i) => {
    const side = i === 0 ? -1 : 1
    const mesh = new InstancedMesh(geometry, material, 2)
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.34)
    // Öndeki pul arkadakinin kenarına yaslanır, hem yüzü hem kalınlığı görünür.
    mesh.setMatrixAt(0, new Matrix4().compose(new Vector3(side * 0.49, 0.16, 0.2), tilt, new Vector3(1, 1, 1)))
    mesh.setMatrixAt(1, new Matrix4().setPosition(side * 0.49, 0, -0.32))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  })
  studio.shoot(canvas, { objects, look: H / 2, eye: [0, 11, 6.2], zoom: 1.94, shades: [[-0.49, 0, 2.6 * R, 3.4 * R], [0.49, 0, 2.6 * R, 3.4 * R]] })
  for (const object of objects) if (object instanceof InstancedMesh) object.dispose()
  for (const look of looks) look.dispose()
  pearl.dispose()
}

/** Zar takımının küçük resmi: açık ve koyu zar yan yana, üstlerinde altı ve beş. */
export function drawDice(studio: Studio, canvas: HTMLCanvasElement, id: DiceSetId | null) {
  const looks = colors.map(side => dieLook(side, id, studio.anisotropy, 512))
  const objects = looks.map(({ geometry, material }, i) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(i === 0 ? -0.43 : 0.43, DIE_SIZE / 2, i === 0 ? 0.1 : -0.1)
    mesh.quaternion.copy(faceUp(i === 0 ? 6 : 5, i === 0 ? 0.62 : 0.95))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  })
  studio.shoot(canvas, { objects, look: DIE_SIZE / 2 - 0.04, eye: [0, 8.4, 9.4], zoom: 2.24, shades: [[-0.43, 0.1, 1.5, 1.5], [0.43, -0.1, 1.5, 1.5]] })
  for (const look of looks) look.dispose()
}

/** Tahtanın küçük resmi: boş masa, oyundaki çapraz bakışla. */
export function drawBoard(studio: Studio, canvas: HTMLCanvasElement, id: BoardSetId) {
  const { anisotropy, environment } = studio
  const cloth = feltTextures(anisotropy)
  const board = specialBoard(id, { cloth, environment, anisotropy })
  const objects = (Object.entries(buildTable()) as [keyof TableParts, TableParts[keyof TableParts]][]).map(([name, geometry]) => {
    const mesh = new Mesh(geometry, board.materials[name])
    mesh.position.set(-(outer.left + outer.right) / 2, -TABLE.bottom, 0)
    mesh.castShadow = name === 'walnut'
    mesh.receiveShadow = true
    return mesh
  })
  studio.shoot(canvas, { objects, look: -0.4, eye: [6.4, 38, 25], zoom: 0.83, shades: [[0, 0.3, 21, 17.5]], reach: 11 })
  for (const { geometry } of objects) geometry.dispose()
  for (const resource of [board, cloth.color, cloth.normal]) resource.dispose()
}
