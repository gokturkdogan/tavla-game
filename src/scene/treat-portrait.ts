import { Mesh } from 'three'
import type { TreatId } from '@/shop'
import type { Studio } from './studio'
import { finishes, treatMaterials } from './treat-kit'
import { treatParts } from './treat-models'

/** İkramın küçük resmi: tek model, masadakiyle aynı ışıkta. */
export function drawTreat(studio: Studio, canvas: HTMLCanvasElement, id: TreatId, turn: number) {
  const materials = treatMaterials()
  const parts = treatParts(id)
  let top = 0
  const objects = finishes.flatMap(finish => {
    const geometry = parts[finish]
    if (!geometry) return []
    geometry.computeBoundingBox()
    top = Math.max(top, geometry.boundingBox!.max.y)
    const mesh = new Mesh(geometry, materials[finish])
    mesh.rotation.y = turn
    if (finish === 'cam') mesh.renderOrder = 1
    return mesh
  })
  studio.shoot(canvas, { objects, look: top * 0.42, eye: [0, 9.4 + top / 2, 8.4], zoom: top > 2.4 ? 1.12 : top > 1.2 ? 1.05 : 1.28, shades: [[0, 0, 2.9, 2.9]] })
  for (const resource of [...Object.values(parts), ...Object.values(materials)]) resource.dispose()
}
