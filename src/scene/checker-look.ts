import { MeshPhysicalMaterial, type BufferGeometry, type Texture } from 'three'
import type { Color as Side } from '@/game'
import type { CheckerSetId } from '@/shop'
import { checkerSets, type Tone } from './checker-sets'
import { carvedGeometry, checkerGeometry } from './checkers'
import { carvedTexture, channels, drawnTexture } from './drawn'

/** Tavlanın kendi pulları: sedef ve pirinç şeritli abanoz. */
export const plainCheckers = {
  A: { palette: { body: '#f6ecd8', ring: '#a98d58', edge: '#f6ecd8' }, material: { roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.22, iridescence: 0.35, iridescenceIOR: 1.5 } },
  B: { palette: { body: '#171413', ring: '#8d7142', edge: '#b3925a' }, material: { roughness: 0.62, specularIntensity: 0.45, clearcoat: 0.18, clearcoatRoughness: 0.4 } },
} as const

export type CheckerLook = {
  readonly geometry: BufferGeometry
  readonly material: MeshPhysicalMaterial
  /** Gövde rengi, cebin dibindeki kakmada da kullanılır. */
  readonly body: string
  readonly dispose: () => void
}

/** Bir tarafın pulu. `pearl` yalnız tavlanın kendi açık pulunda kullanılır ve burada bırakılmaz. */
export function checkerLook(side: Side, id: CheckerSetId | null, { pearl, anisotropy, size = 256 }: { pearl: Texture | null; anisotropy: number; size?: number }): CheckerLook {
  if (!id) {
    const { palette, material: finish } = plainCheckers[side]
    const geometry = checkerGeometry(palette)
    const material = new MeshPhysicalMaterial({ ...finish, vertexColors: true, map: side === 'A' ? pearl : null })
    return { geometry, material, body: palette.body, dispose: () => [geometry, material].forEach(resource => resource.dispose()) }
  }
  const { tones, depth, surface, glow, coat, draw } = checkerSets[id]
  const names = Object.keys(depth) as Tone[]
  const each = (value: (tone: Tone) => string) => Object.fromEntries(names.map(tone => [tone, value(tone)])) as Record<Tone, string>
  const map = drawnTexture(size, anisotropy, draw, tones[side])
  const normalMap = carvedTexture(size, anisotropy, draw, depth, 3 * size / 256, 2)
  // Yeşil kanal pürüz, mavi kanal metalliktir.
  const finish = drawnTexture(size, anisotropy, draw, each(tone => channels(0, ...surface[tone])), false)
  const light = glow?.[side]
  const emissiveMap = light && Object.keys(light).length > 0 ? drawnTexture(size, anisotropy, draw, each(tone => light[tone] ?? '#000')) : null
  const geometry = carvedGeometry()
  const material = new MeshPhysicalMaterial({
    ...coat?.[side], vertexColors: true, map, normalMap, roughnessMap: finish, metalnessMap: finish, roughness: 1, metalness: 1,
    ...(emissiveMap && { emissive: '#fff', emissiveMap }),
  })
  return {
    geometry, material, body: tones[side].body,
    dispose: () => [geometry, material, map, normalMap, finish, emissiveMap].forEach(resource => resource?.dispose()),
  }
}
