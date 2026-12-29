import { MeshPhysicalMaterial, RingGeometry, Shape, ShapeGeometry, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Color as Side } from '@/game'
import type { DiceSetId } from '@/shop'
import { dieGeometry, pipGeometry, pipPlaces, type DieSkin } from './dice'
import { DIE_SIZE } from './dice-motion'
import { diceSets, type DieTone, type PipShape } from './dice-sets'
import { drawnTexture, spokes, TURN } from './drawn'

export const plainDice = { A: ['#f3e7cf', '#1c1613'], B: ['#2a1f1a', '#f3dfb4'] } as const

const flat = (points: readonly (readonly [number, number])[]) => {
  const shape = new Shape()
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)))
  return new ShapeGeometry(shape)
}
/** Beneklerin yarıçapı en çok 0.074'tür, altılıda yan yana değmezler. */
const pips: Readonly<Record<PipShape, () => BufferGeometry>> = {
  cicek: () => flat(Array.from({ length: 40 }, (_, i): [number, number] => {
    const angle = TURN * i / 40
    const r = 0.052 + 0.019 * Math.cos(5 * angle)
    return [r * Math.sin(angle), r * Math.cos(angle)]
  })),
  yildiz: () => flat(spokes(5, 0.074, 0.034, Math.PI / 2)),
  halka: () => new RingGeometry(0.026, 0.062, 24, 1),
  elmas: () => flat([[0, 0.074], [0.054, 0], [0, -0.074], [-0.054, 0]]),
  kare: () => flat([[0.052, 0.052], [-0.052, 0.052], [-0.052, -0.052], [0.052, -0.052]]),
  damla: () => flat([[0.004, 0.076], [0.026, 0.034], [0.05, 0.002], [0.05, -0.03], [0.03, -0.056], [0, -0.066], [-0.03, -0.056], [-0.05, -0.03], [-0.046, 0.008], [-0.026, 0.02], [-0.014, 0.044]]),
  simsek: () => flat([[0.026, 0.076], [-0.05, -0.012], [-0.006, -0.012], [-0.026, -0.076], [0.05, 0.016], [0.006, 0.016]]),
  parilti: () => flat(spokes(4, 0.076, 0.028, Math.PI / 2)),
}

export type DieLook = DieSkin & { readonly dispose: () => void }

/** Bir tarafın zarı. Takımlı zarda gövde ile benekler ayrı malzemedir, benek de ışıyabilir. */
export function dieLook(side: Side, id: DiceSetId | null, anisotropy: number, size = 256): DieLook {
  if (!id) {
    const [body, pip] = plainDice[side]
    const geometry = dieGeometry(body, pip)
    const material = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 })
    return { geometry, material, dispose: () => [geometry, material].forEach(resource => resource.dispose()) }
  }
  const { tones, corner, pip, finish, pipFinish, glow, draw } = diceSets[id]
  const solids = [
    new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, corner).toNonIndexed(),
    mergeGeometries(pipPlaces().map(place => pipGeometry(pips[pip]()).toNonIndexed().applyMatrix4(place)))!,
  ]
  for (const solid of solids) solid.clearGroups()
  const geometry = mergeGeometries(solids, true)!
  for (const solid of solids) solid.dispose()

  const { pip: pipColor, ...bodyTones } = tones[side]
  const { pip: pipGlow, ...bodyGlow } = glow?.[side] ?? {}
  const map = drawnTexture(size, anisotropy, draw, bodyTones)
  const dark: Record<DieTone, string> = { body: '#000000', ink: '#000000', second: '#000000', edge: '#000000' }
  const emissiveMap = Object.keys(bodyGlow).length > 0 ? drawnTexture(size, anisotropy, draw, { ...dark, ...bodyGlow }) : null
  const material = [
    new MeshPhysicalMaterial({ ...finish, map, ...(emissiveMap && { emissive: '#fff', emissiveMap }) }),
    new MeshPhysicalMaterial({ ...pipFinish, color: pipColor, ...(pipGlow && { emissive: pipGlow }) }),
  ]
  return { geometry, material, dispose: () => [geometry, ...material, map, emissiveMap].forEach(resource => resource?.dispose()) }
}
