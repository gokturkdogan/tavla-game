import { MeshPhysicalMaterial, MeshStandardMaterial, type Texture } from 'three'
import { brand } from '@/brand'
import type { BoardSetId } from '@/shop'
import { boardSets, type Surface } from './board-sets'
import type { Tone } from './checker-sets'
import { carvedTexture, channels, drawnTexture, type Paper } from './drawn'
import { PLAN, type TableParts } from './table'
import type { feltTextures, woodTextures } from './textures'

/** Pirincin durağan parlaklığı. */
export const SHINE = 0.85
type Fabric = {
  readonly wood: ReturnType<typeof woodTextures>
  readonly cloth: ReturnType<typeof feltTextures>
  /** Metalin yansıması kendi ortam haritasından gelir, el sonunda yalnız o döner. */
  readonly environment: Texture
  readonly anisotropy: number
}
export type BoardLook = {
  readonly materials: Readonly<Record<keyof TableParts, MeshStandardMaterial>>
  /** Cep kakmasının halkası ve el sonu ışığı. */
  readonly accent: string
  readonly sweep: string
  readonly dispose: () => void
}

const { rim, felt, point } = PLAN
/** Çizimlerin piksel boyları. Keçe bütün tahtayı kaplar, en büyüğü odur. */
const papers = {
  frame: { width: 1024, height: 256, scale: 1024 / rim.along, x: 512, y: 128, repeat: true },
  felt: { width: 1536, height: Math.round(1536 * felt.depth / felt.width), scale: 1536 / felt.width, x: -felt.x0 * 1536 / felt.width, y: -felt.z0 * 1536 / felt.width },
  point: { width: 192, height: 192 * point.length, scale: 192, x: 96, y: 0 },
} satisfies Record<string, Paper>

/** Çizimi renk, pürüz, kabartma ve ışıma dokularına çevirir. Doku ikinci koordinatla serilir, kumaşın lifi ilkinde kalır. */
function surface({ draw, tones, finish, depth, glow, coat }: Surface, paper: Paper, anisotropy: number, weave: Texture | null = null) {
  const names = Object.keys(tones) as Tone[]
  const each = (value: (tone: Tone) => string) => Object.fromEntries(names.map(tone => [tone, value(tone)])) as Record<Tone, string>
  const map = drawnTexture(paper, anisotropy, draw, tones)
  // Yeşil kanal pürüz, mavi kanal metalliktir.
  const shine = drawnTexture(paper, anisotropy, draw, each(tone => channels(0, ...finish[tone])), false)
  const relief = depth ? carvedTexture(paper, anisotropy, draw, depth, 4, 1) : null
  const light = glow ? drawnTexture(paper, anisotropy, draw, each(tone => glow[tone] ?? '#000')) : null
  const textures = [map, shine, relief, light].filter(texture => texture !== null)
  for (const texture of textures) texture.channel = 1
  const look = {
    map, normalMap: relief ?? weave, roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1,
    ...(light && { emissive: '#fff', emissiveMap: light }),
  }
  return { material: coat ? new MeshPhysicalMaterial({ ...coat, ...look }) : new MeshStandardMaterial(look), textures }
}

/** Tavlanın kendi tahtası: ceviz çerçeve, petrol keçe, kiremit ve açık ahşap haneler, pirinç çıta. */
function plainBoard({ wood, cloth, environment }: Fabric): BoardLook['materials'] {
  const grain = { normalMap: wood.normal, roughnessMap: wood.roughness }
  return {
    walnut: new MeshStandardMaterial({ map: wood.walnut, ...grain }),
    felt: new MeshStandardMaterial({ color: '#215761', map: cloth.color, normalMap: cloth.normal, roughness: 1, envMapIntensity: 0.7, vertexColors: true }),
    red: new MeshStandardMaterial({ color: '#ab5238', map: wood.veneer, ...grain, roughness: 1.4 }),
    light: new MeshStandardMaterial({ color: '#cfb583', map: wood.veneer, ...grain, roughness: 1.4 }),
    brass: new MeshStandardMaterial({ color: brand.colors.pirinc, metalness: 1, roughness: 0.34, envMap: environment, envMapIntensity: SHINE }),
    dark: new MeshStandardMaterial({ color: '#4b3315', metalness: 1, roughness: 0.5 }),
    arrow: new MeshStandardMaterial({ color: brand.colors.pirinc, roughness: 0.75, transparent: true, opacity: 0.75, depthWrite: false }),
  }
}

/** Masanın malzemeleri. `id` yoksa tavlanın kendi tahtasıdır. Ortak dokular burada bırakılmaz. */
export function boardLook(id: BoardSetId | null, fabric: Fabric): BoardLook {
  if (id) return specialBoard(id, fabric)
  const materials = plainBoard(fabric)
  return { materials, accent: '#e2c48c', sweep: '#ffc887', dispose: () => Object.values(materials).forEach(material => material.dispose()) }
}

/** Dükkândaki tahta. Ahşap dokusu istemez, vitrin onu hiç üretmez. */
export function specialBoard(id: BoardSetId, { anisotropy, cloth, environment }: Omit<Fabric, 'wood'>): BoardLook {
  const { frame, felt: ground, points, trim, screw, accent, sweep } = boardSets[id]
  const parts = {
    walnut: surface(frame, papers.frame, anisotropy),
    felt: surface(ground, papers.felt, anisotropy, ground.woven ? cloth.normal : null),
    red: surface(points[0], papers.point, anisotropy),
    light: surface(points[1], papers.point, anisotropy),
  }
  Object.assign(parts.felt.material, { vertexColors: true, envMapIntensity: 0.7 })
  const materials = {
    walnut: parts.walnut.material, felt: parts.felt.material, red: parts.red.material, light: parts.light.material,
    brass: new MeshStandardMaterial({
      color: trim.color, metalness: trim.metalness ?? 1, roughness: trim.roughness, envMap: environment, envMapIntensity: SHINE, ...(trim.glow && { emissive: trim.glow, emissiveIntensity: 0.9 }),
    }),
    dark: new MeshStandardMaterial({ color: screw, metalness: 1, roughness: 0.5 }),
    arrow: new MeshStandardMaterial({ color: accent, roughness: 0.75, transparent: true, opacity: 0.55, depthWrite: false }),
  }
  return {
    materials, accent, sweep,
    dispose: () => [...Object.values(materials), ...Object.values(parts).flatMap(({ textures }) => textures)].forEach(resource => resource.dispose()),
  }
}
