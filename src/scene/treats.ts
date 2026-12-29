import { Group, Mesh, Sprite, SpriteMaterial, Vector3, type BufferGeometry, type Material, type Object3D, type Texture } from 'three'
import type { Color } from '@/game'
import type { Treat } from '@/play/match-view'
import type { TreatId } from '@/shop'
import { LATE_MS, type Contact } from './contact'
import { outer, TABLE } from './layout'
import { finishes, steamFrom, TREAT_HEIGHT, TREAT_RADIUS, treatParts, type Finish, type TreatParts } from './treat-models'

/**
 * İkramların dizilişi. `sira`: bakanınkiler masanın önünde, rakibinkiler arkasında. `yan`: hepsi masanın solunda alt alta.
 * Hangisinde masa büyük kalıyorsa kadraj onu seçer.
 */
export type Arrangement = 'sira' | 'yan'
export const arrangements = ['sira', 'yan'] as const
/** Yerleşimin ikram boyu ve tahtadan uzaklığı. */
const SCALE: Record<Arrangement, number> = { sira: 1.25, yan: 1 }
const GAP = 0.2

/** Koltuğun `slot` numaralı yeri. İki oyuncu birbirinin 180 derece dönmüş halini görür, yalnız `yan` dizilişte ikisi de solda durur. */
export function treatSpot(viewer: Color, { seat, slot }: Pick<Treat, 'seat' | 'slot'>, arrangement: Arrangement): { x: number; z: number; scale: number } {
  const side = seat === viewer ? 1 : -1
  const scale = SCALE[arrangement]
  const away = TREAT_RADIUS * scale + GAP
  return arrangement === 'sira'
    ? { x: side * (-5.6 + slot * 2.75), z: side * (outer.depth + away), scale }
    : { x: outer.left - away, z: side * (5.35 - slot * 2.15), scale }
}

/** Kadrajın içine alması gereken köşeler. `weight` 0 iken masanın kenarında, 1 iken ikramın çevresindedir: masa yer açarken sıçramaz. */
export function treatCorners(viewer: Color, treats: readonly { treat: Pick<Treat, 'seat' | 'slot'>; weight: number }[], arrangement: Arrangement): Vector3[] {
  const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
  return treats.flatMap(({ treat, weight }) => {
    const { x, z, scale } = treatSpot(viewer, treat, arrangement)
    const reach = TREAT_RADIUS * scale
    return [-1, 1].flatMap(dx => [-1, 1].flatMap(dz => [0, TREAT_HEIGHT * scale].map(up => {
      const corner = new Vector3(x + dx * reach, TABLE.bottom + up, z + dz * reach)
      const edge = new Vector3(limit(corner.x, outer.left, outer.right), limit(corner.y, TABLE.bottom, TABLE.rimTop), limit(corner.z, -outer.depth, outer.depth))
      return edge.lerp(corner, weight)
    })))
  })
}

/** Masanın ikrama yer açması, düşüş ve ardından iki küçük sekme. */
const ROOM_MS = 450
const FALL_MS = 620
const HOPS = [{ at: FALL_MS, ms: 230, height: 0.42 }, { at: FALL_MS + 230, ms: 130, height: 0.1 }] as const
export const DROP_MS = FALL_MS + 360
const FALL_HEIGHT = 9
const STEAM_MS = 5200
const PUFFS = 3

/** Düşüşün `elapsed` anındaki duruşu: yerden yükseklik ve sönen salınım. */
export function dropPose(elapsed: number): { height: number; turn: number; tilt: number; squash: number } {
  const t = Math.min(1, Math.max(0, elapsed / FALL_MS))
  const hop = HOPS.find(({ at, ms }) => elapsed >= at && elapsed < at + ms)
  const u = hop ? (elapsed - hop.at) / hop.ms : 0
  const settle = Math.min(1, Math.max(0, elapsed / DROP_MS))
  const left = (1 - settle) ** 2
  // Değdiği an çok az basıklaşır, porselen gibi hemen toparlanır.
  const pressed = elapsed >= FALL_MS ? Math.exp(-(elapsed - FALL_MS) / 60) * 0.1 : 0
  return { height: hop ? hop.height * 4 * u * (1 - u) : FALL_HEIGHT * (1 - t * t), turn: -2.4 * left, tilt: 0.16 * left * Math.sin(settle * 9), squash: 1 - pressed }
}

type Placed = { treat: Treat; group: Group; shade: Mesh; dropAt: number | null; heard: number; steamAt: number | null; puffs: Sprite[] }

/** Tahtanın yanında duran çay, kahve ve tatlılar. Maç boyunca kalır, duran ikram çizim istemez. */
export class TreatLayer {
  private placed: Placed[] = []
  private readonly parts = new Map<TreatId, TreatParts>()
  private viewer: Color = 'A'
  private arrangement: Arrangement = 'sira'

  constructor(
    private readonly scene: Object3D,
    private readonly look: {
      materials: Record<Finish, Material>
      /** Tabağın altındaki yumuşak kararma. */
      shade: { geometry: BufferGeometry; material: Material }
      steam: Texture
      own: <T extends { dispose: () => void }>(resource: T) => T
    },
    private readonly touch: (contact: Contact) => void,
  ) {}

  /** Yer açılıyor veya ikram iniyor. Gölge de yenilenir. */
  get moving(): boolean {
    return this.placed.some(({ dropAt }) => dropAt !== null)
  }

  get steaming(): boolean {
    return this.placed.some(({ steamAt }) => steamAt !== null)
  }

  get count(): number {
    return this.placed.length
  }

  /** Kadrajın köşeleri. Yeni ikramın yeri, o gelmeden hemen önce açılır. `share` 0 iken yalnız masa kadrajdadır. */
  corners(now: number, share = 1): Vector3[] {
    return treatCorners(this.viewer, this.placed.map(({ treat, dropAt }) => {
      const t = dropAt === null ? 1 : Math.min(1, Math.max(0, (now - dropAt + ROOM_MS) / ROOM_MS))
      return { treat, weight: share * t * t * (3 - 2 * t) }
    }), this.arrangement)
  }

  private model({ item }: Treat): Group {
    let parts = this.parts.get(item)
    if (!parts) {
      parts = treatParts(item)
      Object.values(parts).forEach(this.look.own)
      this.parts.set(item, parts)
    }
    const group = new Group()
    for (const finish of finishes) {
      const geometry = parts[finish]
      if (!geometry) continue
      const mesh = new Mesh(geometry, this.look.materials[finish])
      mesh.castShadow = mesh.receiveShadow = finish !== 'cam'
      // Cam, içindeki sıvıdan sonra çizilir.
      if (finish === 'cam') mesh.renderOrder = 1
      group.add(mesh)
    }
    return group
  }

  /** Listeyi masaya koyar. Yeni gelenler `drop` ise sırayla yukarıdan iner. */
  show(treats: readonly Treat[], viewer: Color, now: number, drop: boolean) {
    this.viewer = viewer
    this.placed = this.placed.filter(({ treat: { seat, slot }, group, shade, puffs }) => {
      if (treats.some(treat => treat.seat === seat && treat.slot === slot)) return true
      this.scene.remove(group, shade, ...puffs)
      return false
    })
    for (const treat of treats) {
      if (this.placed.some(({ treat: { seat, slot } }) => seat === treat.seat && slot === treat.slot)) continue
      const group = this.model(treat)
      const shade = new Mesh(this.look.shade.geometry, this.look.shade.material)
      this.scene.add(group, shade)
      const wait = Math.max(ROOM_MS, ...this.placed.map(({ dropAt }) => (dropAt === null ? 0 : dropAt - now + 260)))
      this.placed.push({ treat, group, shade, dropAt: drop ? now + wait : null, heard: 0, steamAt: null, puffs: [] })
    }
    this.arrange(this.arrangement, now)
  }

  arrange(arrangement: Arrangement, now: number) {
    this.arrangement = arrangement
    for (const item of this.placed) this.pose(item, now)
  }

  private pose({ treat, group, shade, dropAt }: Placed, now: number) {
    const { x, z, scale } = treatSpot(this.viewer, treat, this.arrangement)
    const { height, turn, tilt, squash } = dropAt === null ? { height: 0, turn: 0, tilt: 0, squash: 1 } : dropPose(now - dropAt)
    group.visible = shade.visible = dropAt === null || now >= dropAt
    group.position.set(x, TABLE.bottom + height, z)
    // Fincan kulpu ve kaşık her yerde aynı yöne bakmasın diye duruş yere göre biraz döner.
    group.rotation.set(tilt, 0.35 * (treat.slot - 1) + turn, tilt * 0.7)
    group.scale.set(scale * (2 - squash), scale * squash, scale * (2 - squash))
    // Yaklaşan ikramın kararması yerde toplanır.
    const near = Math.max(0, 1 - height / 5)
    shade.position.set(x + 0.05, TABLE.bottom + 0.004, z + 0.05)
    shade.scale.set(3.1 * scale * near + 0.001, 1, 3.1 * scale * near + 0.001)
  }

  update(now: number) {
    for (const item of this.placed) {
      if (item.dropAt === null) continue
      const elapsed = now - item.dropAt
      const hits = [FALL_MS, HOPS[1].at]
      while (item.heard < hits.length && elapsed >= hits[item.heard]!) {
        if (elapsed - hits[item.heard]! < LATE_MS) this.touch({ kind: 'treat', strength: item.heard === 0 ? 1 : 0.35, x: item.group.position.x })
        item.heard++
      }
      if (elapsed >= DROP_MS) {
        item.dropAt = null
        if (steamFrom[item.treat.item]) this.startSteam(item, now)
      }
      this.pose(item, now)
    }
  }

  private startSteam(item: Placed, now: number) {
    item.steamAt = now
    item.puffs = Array.from({ length: PUFFS }, () => {
      const puff = new Sprite(this.look.own(new SpriteMaterial({ map: this.look.steam, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })))
      puff.renderOrder = 2
      this.scene.add(puff)
      return puff
    })
  }

  /** Sıcak içeceğin birkaç saniyelik dumanı. Sonsuza dek tütmez, bekleyen masa çizim istemez. */
  steam(now: number) {
    for (const item of this.placed) {
      if (item.steamAt === null) continue
      const elapsed = now - item.steamAt
      const { x, z } = item.group.position
      const scale = item.group.scale.x
      const from = TABLE.bottom + steamFrom[item.treat.item]! * scale
      item.puffs.forEach((puff, i) => {
        const cycle = 1700
        const t = ((elapsed + i * cycle / PUFFS) % cycle) / cycle
        const life = Math.min(1, elapsed / 500, (STEAM_MS - elapsed) / 900)
        puff.position.set(x + 0.16 * Math.sin(t * 5 + i * 2.1), from + t * 1.7, z)
        puff.scale.setScalar(scale * (0.4 + t * 0.75))
        puff.material.opacity = Math.max(0, life) * 0.42 * Math.sin(Math.PI * t)
      })
      if (elapsed < STEAM_MS) continue
      item.steamAt = null
      for (const puff of item.puffs.splice(0)) this.scene.remove(puff)
    }
  }
}
