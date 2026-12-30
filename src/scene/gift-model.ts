import {
  CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SplineCurve, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
  type BufferGeometry, type Material, type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { isSpecialAvatar, stillAvatarSrc, type AvatarId } from '@/avatars'
import type { Claim } from '@/daily'
import { colors } from '@/game'
import { isEffectId, isFrameId, wearKindOf, type BoardSetId, type CheckerSetId, type DiceSetId, type EffectId, type FrameId, type ItemId } from '@/shop'
import { specialBoard } from './board-look'
import { checkerLook } from './checker-look'
import { DIE_SIZE, faceUp } from './dice-motion'
import { dieLook } from './die-look'
import { TURN } from './drawn'
import { CHECKER, outer, TABLE } from './layout'
import { coinGeometry } from './reward-models'
import { buildTable, type TableParts } from './table'
import type { feltTextures } from './textures'
import { Kit, mix, treatMaterials, type Finish } from './treat-kit'

// Sandıktan yükselen hediye. Her modelin yüzü +z yönündedir ve boyu iki birim dolayındadır, sahne onu kameraya çevirir.

type Disposable = { dispose: () => void }
/** `parts` kendi içinde de döner: iki zar, iki pul, üç para. `sway` bütün olarak salınan modeldir, yükselirken `turns` tur atar. */
export type Gift = { readonly object: Group; readonly parts: readonly Object3D[]; readonly sway: boolean; readonly turns: number; readonly owned: readonly Disposable[] }
/** Süslerin üstünde gösterileceği oyuncu. */
export type Wearer = { readonly name: string; readonly avatar: AvatarId }
type Studio = { readonly anisotropy: number; readonly cloth: ReturnType<typeof feltTextures>; readonly environment: MeshStandardMaterial['envMap']; readonly wearer: Wearer; readonly font: string }

// Karşıdan duran para karanlık yönü yansıtıp zeytin rengine kaçar, hafif iç ışık sıcak tutar.
const gold = () => new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.3, envMapIntensity: 1.8, emissive: '#8f5200', emissiveIntensity: 0.55 })
const mesh = (geometry: BufferGeometry, material: Material | Material[]) => {
  const made = new Mesh(geometry, material)
  made.castShadow = true
  return made
}
const pack = (parts: readonly Object3D[], owned: readonly Disposable[], sway = false): Gift => {
  const object = new Group()
  object.add(...parts)
  return { object, parts, sway, turns: 2, owned }
}

function coins(): Gift {
  const [geometry, material] = [coinGeometry(), gold()]
  const parts = ([[-0.62, -0.22, 0, 0.95], [0.62, -0.22, 0, 0.95], [0, 0.34, 0.2, 1.2]] as const).map(([x, y, z, size]) => {
    const coin = mesh(geometry, material)
    coin.position.set(x, y, z)
    coin.scale.setScalar(size)
    return coin
  })
  return pack(parts, [geometry, material])
}

/** Ağzı iple büzülmüş kadife altın kesesi. */
function purse(): Gift {
  const kit = new Kit()
  const cloth = (x: number, y: number, z: number) => mix('#5c1230', '#c2325a', 0.45 + 0.35 * Math.sin(9 * Math.atan2(z, x)) * Math.min(1, Math.max(0, y + 0.9)) + 0.2 * y)
  const profile = new SplineCurve([[0, -0.86], [0.36, -0.85], [0.7, -0.68], [0.86, -0.32], [0.8, 0.04], [0.58, 0.33], [0.32, 0.52], [0.26, 0.61], [0.36, 0.75], [0.53, 0.92]].map(([r, y]) => new Vector2(r, y)))
  kit.lathe('mat', [...profile.getPoints(48).map(({ x, y }) => [Math.max(0, x), y] as [number, number]), [0.48, 0.93], [0.3, 0.78], [0.2, 0.62]], cloth, {}, 72)
  kit.add('metal', new TorusGeometry(0.29, 0.06, 10, 36).rotateX(Math.PI / 2), '#ffcf5e', { at: [0, 0.57, 0] })
  for (const side of [-1, 1]) {
    kit.tube('metal', [[side * 0.1, 0.56, 0.28], [side * 0.24, 0.4, 0.5], [side * 0.3, 0.16, 0.74]], 0.032, '#ffcf5e', { steps: 10 })
    kit.ball('metal', 0.075, '#ffcf5e', { at: [side * 0.3, 0.12, 0.76] })
  }
  const materials = treatMaterials()
  const parts = kit.build()
  const bag = new Group()
  for (const [finish, geometry] of Object.entries(parts) as [Finish, BufferGeometry][]) bag.add(mesh(geometry, materials[finish]))
  const [seal, shine] = [coinGeometry(), gold()]
  const badge = mesh(seal, shine)
  badge.position.set(0, -0.3, 0.92)
  badge.rotation.x = 0.06
  badge.scale.setScalar(0.72)
  const crown = [[-0.14, 0.86, 0.1, 0.5], [0.16, 0.9, -0.02, -0.6], [0.02, 1.0, 0.04, 0.1]].map(([x, y, z, turn]) => {
    const coin = mesh(seal, shine)
    coin.position.set(x!, y!, z!)
    coin.rotation.set(0.5, turn!, 0.3)
    coin.scale.setScalar(0.46)
    return coin
  })
  bag.add(badge, ...crown)
  return { ...pack([bag], [...Object.values(materials), ...Object.values(parts), seal, shine], true), parts: [] }
}

function dice(id: DiceSetId, { anisotropy }: Studio): Gift {
  const looks = colors.map(side => dieLook(side, id, anisotropy, 512))
  const parts = looks.map(({ geometry, material }, i) => {
    const holder = new Group()
    const die = mesh(geometry, material as Material)
    // Üstteki yüz kameraya eğilir, üç yüz birden görünür.
    die.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.75).multiply(faceUp(i === 0 ? 6 : 5, i === 0 ? 0.62 : 0.95)))
    die.scale.setScalar(0.98 / DIE_SIZE)
    holder.add(die)
    holder.position.set(i === 0 ? -0.68 : 0.68, i === 0 ? 0.16 : -0.16, 0)
    return holder
  })
  return pack(parts, looks)
}

function checkers(id: CheckerSetId, { anisotropy }: Studio): Gift {
  const looks = colors.map(side => checkerLook(side, id, { pearl: null, anisotropy, size: 512 }))
  const parts = looks.map(({ geometry, material }, i) => {
    const holder = new Group()
    const pull = mesh(geometry, material as Material)
    pull.rotation.x = Math.PI / 2 - 0.12
    pull.scale.setScalar(0.72 / CHECKER.radius)
    holder.add(pull)
    holder.position.set(i === 0 ? -0.6 : 0.6, i === 0 ? 0.24 : -0.2, i === 0 ? 0 : 0.35)
    return holder
  })
  return pack(parts, looks)
}

function board(id: BoardSetId, { anisotropy, cloth, environment }: Studio): Gift {
  const look = specialBoard(id, { cloth, environment: environment!, anisotropy })
  const table = new Group()
  const geometries: BufferGeometry[] = []
  for (const [name, geometry] of Object.entries(buildTable()) as [keyof TableParts, BufferGeometry][]) {
    const part = mesh(geometry, look.materials[name])
    part.position.set(-(outer.left + outer.right) / 2, -TABLE.bottom, 0)
    geometries.push(geometry)
    table.add(part)
  }
  table.scale.setScalar(2.7 / (outer.right - outer.left))
  table.rotation.x = 0.95
  // Altı boş olan tahta arkasını göstermez.
  return { ...pack([table], [look, ...geometries], true), parts: [], turns: 0.12 }
}

const image = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
  const picture = new Image()
  picture.onload = () => resolve(picture)
  // Resmi gelmeyen hediye de sandıktan çıkar, yüzü boş altın kalır.
  picture.onerror = () => resolve(null)
  picture.src = src
})

function painted(width: number, height: number, anisotropy: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width, height })
  draw(canvas.getContext('2d')!)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = anisotropy
  return map
}

/** Rengi CSS'te çizilen çerçeveler. Duraklar `avatar.module.css` ile aynı sıradadır. */
const hoops: Partial<Record<FrameId, readonly string[]>> = {
  'cerceve-pirinc': ['#6f4d1d', '#f3d995', '#a67a35', '#fff1c4', '#8a6126', '#e7c678', '#7a5420', '#f3d995'],
  'cerceve-sedef': ['#3a2118', '#fdf6e6', '#d9e6e2', '#3a2118', '#f3dfe0', '#fdf6e6', '#3a2118', '#d9e6e2', '#fdf6e6', '#3a2118', '#f3dfe0', '#fdf6e6'],
  'cerceve-neon': ['#35f2ff', '#b04bff', '#ff4fc3', '#b04bff'],
  'cerceve-buz': ['#ffffff', '#7fd4ff', '#d8f4ff', '#4aa8e0', '#ffffff', '#9fe1ff', '#3b95d1', '#f2fcff'],
  'cerceve-alev': ['#ffe27a', '#ff8a1f', '#d92d16', '#ffb02e', '#ffe27a', '#ff5a1a', '#b81f12', '#ff9d25'],
  'cerceve-gokkusagi': ['#ff5f6d', '#ffb347', '#ffe66d', '#5fe08a', '#4cc9ff', '#9b6bff', '#ff6ad5'],
}
const FACE = 0.86

/** Avatar madalyonu. Çerçeve hediyesinde çevresini çerçeve sarar. */
async function medal(avatar: AvatarId, frame: FrameId | null, { anisotropy }: Studio): Promise<Gift> {
  const [face, ring] = await Promise.all([image(stillAvatarSrc(avatar)), frame && !hoops[frame] ? image(`/frames/${frame}.svg`) : null])
  const kit = new Kit()
  kit.add('metal', new CylinderGeometry(FACE + 0.02, FACE + 0.02, 0.16, 64).rotateX(Math.PI / 2), '#f0bd55')
  const stops = frame && hoops[frame]
  if (stops) {
    kit.add(frame === 'cerceve-pirinc' ? 'metal' : 'parlak', new TorusGeometry(FACE + 0.1, 0.13, 18, 120), (x, y) => {
      const at = ((Math.atan2(x, y) / TURN + 1) % 1) * stops.length
      return mix(stops[Math.floor(at) % stops.length]!, stops[(Math.floor(at) + 1) % stops.length]!, at % 1)
    })
  } else if (!ring) {
    kit.add('metal', new TorusGeometry(FACE + 0.04, 0.09, 14, 90), '#ffcf5e')
  }
  const materials = treatMaterials()
  const geometries = kit.build()
  const owned: Disposable[] = [...Object.values(materials), ...Object.values(geometries)]
  const parts: Object3D[] = (Object.entries(geometries) as [Finish, BufferGeometry][]).map(([finish, geometry]) => mesh(geometry, materials[finish]))
  if (face) {
    const map = painted(512, 512, anisotropy, pen => pen.drawImage(face, 0, 0, 512, 512))
    const [disc, material] = [new CircleGeometry(FACE, 64), new MeshPhysicalMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.15 })]
    for (const turn of [0, Math.PI]) {
      const side = mesh(disc, material)
      side.position.z = turn ? -0.085 : 0.085
      side.rotation.y = turn
      parts.push(side)
    }
    owned.push(map, disc, material)
  }
  if (ring) {
    const map = painted(1024, 1024, anisotropy, pen => pen.drawImage(ring, 0, 0, 1024, 1024))
    // Çizim avatarın %12 dışına taşar. Üst üste duran ince katmanlar ona kalınlık verir.
    const [sheet, material] = [new PlaneGeometry(FACE * 2.48, FACE * 2.48), new MeshStandardMaterial({ map, alphaTest: 0.45, side: DoubleSide, roughness: 0.4, metalness: 0.15 })]
    for (let i = 0; i < 9; i++) {
      const layer = mesh(sheet, material)
      layer.position.z = 0.02 + i * 0.014
      parts.push(layer)
    }
    owned.push(map, sheet, material)
  }
  return { ...pack(parts, owned, true), parts: [] }
}

/** İsim efektlerinin renkleri, `player-name.module.css` ile aynı. `glow` neon ışımasıdır. */
const inks: Readonly<Record<EffectId, { readonly glow: string; readonly ink: readonly string[] }>> = {
  'isim-mavi': { glow: '#18b7ff', ink: ['#c9f3ff'] }, 'isim-pembe': { glow: '#ff3fb4', ink: ['#ffd9f0'] }, 'isim-yesil': { glow: '#2bff88', ink: ['#d5ffe4'] },
  'isim-mor': { glow: '#9a4dff', ink: ['#ead9ff'] }, 'isim-turuncu': { glow: '#ff7a1a', ink: ['#ffe6cf'] },
  'isim-altin': { glow: '#8a5a12', ink: ['#d9a441', '#ffe9a8', '#e0ae4d', '#fffbe6', '#e0ae4d', '#ffe9a8', '#d9a441'] },
  'isim-alev': { glow: '#ff6a1a', ink: ['#ffdf6b', '#ff9a3c', '#ff7a5c', '#ff9a3c', '#ffdf6b'] },
  'isim-gokkusagi': { glow: '#5a4a7a', ink: ['#ff9aa2', '#ffd48a', '#f6f79a', '#9df0b4', '#97dcff', '#d0b3ff', '#ff9aa2'] },
  'isim-krom': { glow: '#5a6b7c', ink: ['#aebccb', '#ffffff', '#93a4b6', '#e6eef6', '#ffffff', '#9fb0c1', '#f4f9ff'] },
  'isim-buz': { glow: '#7fd4ff', ink: ['#a9e4ff', '#ffffff', '#7fd0f7', '#e4f8ff', '#8fd9fb'] },
  'isim-deniz': { glow: '#2f8fa0', ink: ['#57d6c4', '#6fbdf5', '#b9f7ec', '#57d6c4', '#7cc4ff'] },
  'isim-yakut': { glow: '#ff3a5c', ink: ['#ff8a9c', '#ffc4cc', '#ff7088', '#ffeef0', '#ff7088'] },
  'isim-galaksi': { glow: '#9b6bff', ink: ['#ff9be0', '#c3a6ff', '#8fd8ff', '#c3a6ff', '#ff9be0'] },
}

/** Oyuncunun kendi adının yazdığı ışıklı isimlik. */
function plaque(id: EffectId, { anisotropy, wearer, font }: Studio): Gift {
  const { glow, ink } = inks[id]
  const [width, height] = [2.5, 0.94]
  const map = painted(1024, 384, anisotropy, pen => {
    pen.fillStyle = '#14100f'
    pen.fillRect(0, 0, 1024, 384)
    let size = 190
    do pen.font = `800 ${size -= 6}px ${font}`
    while (size > 60 && pen.measureText(wearer.name).width > 860)
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    const half = pen.measureText(wearer.name).width / 2
    const paint = pen.createLinearGradient(512 - half, 0, 512 + half, 0)
    ink.forEach((color, i) => paint.addColorStop(ink.length > 1 ? i / (ink.length - 1) : 0, color))
    pen.fillStyle = paint
    pen.shadowColor = glow
    for (const blur of [60, 26, 8]) {
      pen.shadowBlur = blur
      pen.fillText(wearer.name, 512, 200)
    }
  })
  const kit = new Kit()
  kit.add('metal', new RoundedBoxGeometry(width + 0.2, height + 0.2, 0.18, 4, 0.08), '#f0bd55')
  for (const x of [-1, 1]) for (const y of [-1, 1]) kit.ball('metal', 0.075, '#fff0c0', { at: [x * (width / 2 + 0.03), y * (height / 2 + 0.03), 0.09] })
  const materials = treatMaterials()
  const geometries = kit.build()
  const [sheet, material] = [new PlaneGeometry(width, height), new MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.35 })]
  const parts = (Object.entries(geometries) as [Finish, BufferGeometry][]).map(([finish, geometry]) => mesh(geometry, materials[finish]))
  for (const turn of [0, Math.PI]) {
    const side = mesh(sheet, material)
    side.position.z = turn ? -0.096 : 0.096
    side.rotation.y = turn
    parts.push(side)
  }
  return { ...pack(parts, [...Object.values(materials), ...Object.values(geometries), map, sheet, material], true), parts: [] }
}

async function thing(item: ItemId, studio: Studio): Promise<Gift> {
  if (isEffectId(item)) return plaque(item, studio)
  if (isFrameId(item)) return medal(studio.wearer.avatar, item, studio)
  if (isSpecialAvatar(item)) return medal(item, null, studio)
  const kind = wearKindOf(item)
  if (kind === 'dice') return dice(item as DiceSetId, studio)
  if (kind === 'checkers') return checkers(item as CheckerSetId, studio)
  return board(item as BoardSetId, studio)
}

/** Az altın para, çok altın kese olarak gelir. Ürün varsa öne o çıkar, altın yanındaki yazıda kalır. */
export async function giftModel({ gold: amount, item }: Pick<Claim, 'gold' | 'item'>, studio: Studio): Promise<Gift> {
  if (item) return thing(item, studio)
  return amount < 40 ? coins() : purse()
}
