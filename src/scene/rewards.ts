import { Euler, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Object3D, type PerspectiveCamera } from 'three'
import type { Color } from '@/game'
import type { Gain } from '@/play/rewards'
import type { Contact } from './contact'
import { outer, slotAxis, slotOf, TABLE } from './layout'
import { hash } from './noise'
import { coinGeometry, labelGeometry } from './reward-models'

/** Masadan yükselen tek yazı. */
type Label = { readonly icon: Gain['kind'] | 'altin'; readonly amount: number; readonly own: boolean; readonly size: number; readonly at: Vector3 }

/** Tek yazının ömrü ve art arda gelenlerin arası. */
const LABEL_MS = 1700
const WIN_MS = 3000
const GAP_MS = 200
const RISE = 1.1
const COINS = 30
const COINS_MS = 2900
/** Kendi kazancın altın, rakibinki bakır renginde yazılır. Yer ve simge de ayırır, yalnız renk konuşmaz. */
const tones = { own: '#ffd05a', rival: '#e2946a' }
const pearls: Record<Color, string> = { A: '#f3e8d2', B: '#3a2c25' }

/** Kazancın masadaki yeri: hanesi, zarların ortası, cep veya masanın ortası. */
export function gainSpot(viewer: Color, { kind, player, point }: Pick<Gain, 'kind' | 'player' | 'point'>): Vector3 {
  if (point !== null) {
    const { x, side } = slotAxis(slotOf(viewer, point))
    return new Vector3(x, 1.4, side * 3.4)
  }
  if (kind === 'cift') return new Vector3((TABLE.wingStart + TABLE.wingEnd) / 2, 1.6, 0)
  if (kind === 'galibiyet') return new Vector3(0, 2, 0)
  return new Vector3((TABLE.trayStart + TABLE.trayEnd) / 2, 1.4, (player === viewer ? 1 : -1) * 2.6)
}

/** Yazılar masanın yanından taşmaz ve birbirini örtmez: sıkışan, masanın ortasına doğru bir satır kayar. */
export function spread(spots: readonly { readonly at: Vector3; readonly width: number; readonly height: number }[]): Vector3[] {
  const placed: { at: Vector3; width: number; height: number }[] = []
  for (const { at, width, height } of spots) {
    const spot = at.clone()
    spot.x = Math.min(outer.right - width / 2, Math.max(outer.left + width / 2, spot.x))
    const step = spot.z > 0 ? -1 : 1
    for (let tries = 0; tries < 8; tries++) {
      const hit = placed.find(other => Math.abs(other.at.x - spot.x) < (other.width + width) / 2 && Math.abs(other.at.z - spot.z) < (other.height + height) / 2)
      if (!hit) break
      spot.z = hit.at.z + step * ((hit.height + height) / 2 + 0.05)
    }
    placed.push({ at: spot, width, height })
  }
  return placed.map(({ at }) => at)
}

/** Yandan dönerek ve yaylanarak açılır, hafifçe salınır, sonunda sahibinin kenarına doğru küçülür. Yazının arkası hiç görünmez. */
export function labelPose(elapsed: number, life: number): { scale: number; spin: number; rise: number; away: number } {
  const born = Math.min(1, Math.max(0, elapsed / 380))
  const back = 1 + 2.4 * (born - 1) ** 3 + 1.4 * (born - 1) ** 2
  const turned = Math.min(1, Math.max(0, elapsed / 620))
  const left = Math.min(1, Math.max(0, (elapsed - life + 420) / 420))
  return { scale: Math.max(0, back) * (1 - left * left), spin: -1.45 * (1 - turned) ** 3 + 0.22 * turned * Math.sin(elapsed / 260), rise: RISE * Math.min(1, elapsed / life) + left * left * 0.6, away: left * left }
}

type Live = { mesh: Mesh; label: Label; start: number; life: number; heard: boolean }

/** Puan ve altın kazanınca masanın üstünde beliren üç boyutlu yazılar ve altın yağmuru. */
export class RewardLayer {
  private live: Live[] = []
  private coinsAt: number | null = null
  private chimed = 0
  private coins: InstancedMesh | null = null
  private readonly known = new Map<string, BufferGeometry>()

  constructor(
    private readonly scene: Object3D,
    private readonly look: { label: MeshStandardMaterial; coin: MeshStandardMaterial; own: <T extends { dispose: () => void }>(resource: T) => T },
    private readonly touch: (contact: Contact) => void,
  ) {}

  get moving(): boolean {
    return this.live.length > 0 || this.coinsAt !== null
  }

  private geometry(icon: Label['icon'], amount: number, own: boolean, player: Color): BufferGeometry {
    const key = `${icon} ${amount} ${own} ${player}`
    const known = this.known.get(key)
    if (known) return known
    const geometry = this.look.own(labelGeometry(icon, amount, tones[own ? 'own' : 'rival'], pearls[player]))
    geometry.computeBoundingBox()
    this.known.set(key, geometry)
    return geometry
  }

  /** `unit` rakam boyunun sahnedeki karşılığıdır, küçük ekranda büyür. */
  show(gains: readonly Gain[], viewer: Color, unit: number, now: number) {
    const labels = gains.flatMap(gain => {
      const own = gain.player === viewer
      const win = gain.kind === 'galibiyet'
      const base = { own, player: gain.player, at: gainSpot(viewer, gain), size: unit * (win && own ? 1.4 : 1), life: win ? WIN_MS : LABEL_MS }
      const label = { ...base, icon: gain.kind as Label['icon'], amount: gain.points }
      return gain.gold > 0 ? [label, { ...base, icon: 'altin' as const, amount: gain.gold }] : [label]
    }).map(label => {
      const geometry = this.geometry(label.icon, label.amount, label.own, label.player)
      const { min, max } = geometry.boundingBox!
      return { ...label, geometry, width: (max.x - min.x) * label.size, height: 1.35 * label.size }
    })
    const spots = spread(labels)
    labels.forEach(({ icon, amount, own, size, life, geometry }, i) => {
      const mesh = new Mesh(geometry, this.look.label)
      // Sayı rozetlerinden sonra çizilir, onların altında kalmaz.
      mesh.renderOrder = 20
      mesh.visible = false
      this.scene.add(mesh)
      this.live.push({ mesh, label: { icon, amount, own, size, at: spots[i]! }, start: now + i * GAP_MS, life, heard: false })
    })
    if (gains.some(({ kind, player }) => kind === 'galibiyet' && player === viewer)) this.pour(now)
  }

  private pour(now: number) {
    if (!this.coins) {
      this.coins = this.look.own(new InstancedMesh(this.look.own(coinGeometry()), this.look.coin, COINS))
      this.coins.frustumCulled = false
      this.scene.add(this.coins)
    }
    this.coins.visible = true
    this.coinsAt = now
    this.chimed = 0
  }

  /** Kesilen gösterim iz bırakmaz: ekran gizlenince veya yeni maç açılınca. */
  clear() {
    for (const { mesh } of this.live.splice(0)) this.scene.remove(mesh)
    this.coinsAt = null
    if (this.coins) this.coins.visible = false
  }

  update(now: number, camera: PerspectiveCamera) {
    this.live = this.live.filter(({ mesh, start, life }) => {
      if (now < start + life) return true
      this.scene.remove(mesh)
      return false
    })
    for (const item of this.live) {
      const { mesh, label: { at, size, own, icon }, start, life } = item
      mesh.visible = now > start
      if (!mesh.visible) continue
      if (!item.heard) {
        item.heard = true
        this.touch({ kind: icon === 'altin' ? 'coin' : 'gain', strength: own ? 1 : 0.5, x: at.x })
      }
      const { scale, spin, rise, away } = labelPose(now - start, life)
      mesh.position.set(at.x, at.y + rise, at.z + (own ? 1 : -1) * away * 2.5)
      mesh.quaternion.copy(camera.quaternion).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spin))
      mesh.scale.setScalar(Math.max(0.001, size * scale))
    }
    if (this.coinsAt !== null) this.rain(now - this.coinsAt)
  }

  /** Paralar masanın ortasından fışkırır, keçeye düşer, bir kez seker ve söner. */
  private rain(elapsed: number) {
    const coins = this.coins!
    const matrix = new Matrix4()
    for (let i = 0; i < COINS; i++) {
      const random = (salt: number) => hash(i, salt, 71)
      const angle = (i + random(1)) / COINS * 2 * Math.PI
      const reach = 2 + 3.6 * random(2)
      const flight = 760 + 420 * random(3)
      const time = elapsed - 25 * i * random(4)
      const t = Math.min(1, Math.max(0, time / flight))
      const u = Math.min(1, Math.max(0, (time - flight) / 260))
      const gone = Math.min(1, Math.max(0, (elapsed - COINS_MS + 500 - 150 * random(5)) / 350))
      const height = 0.14 + 4 * t * (1 - t) * (3.2 + 2.6 * random(6)) + 4 * u * (1 - u) * 0.5
      const out = reach * (t + u * 0.12)
      // Yere yatık durur: para yüzü +z yönünde modellendiği için çeyrek tur devrilir.
      const roll = (1 - t) * 14 + (1 - u) * 1.2
      const rotation = new Quaternion().setFromEuler(new Euler(-Math.PI / 2 + roll, roll * 0.4, random(7) * 6))
      const size = time <= 0 ? 0.0001 : 0.95 * (1 - gone) + 0.0001
      matrix.compose(new Vector3(Math.cos(angle) * out * 1.25, height, Math.sin(angle) * out * 0.85), rotation, new Vector3(size, size, size))
      coins.setMatrixAt(i, matrix)
    }
    coins.instanceMatrix.needsUpdate = true
    for (const at of [820, 1010, 1180]) {
      if (elapsed >= at && this.chimed < at) {
        this.chimed = at
        this.touch({ kind: 'coin', strength: 0.8, x: (at % 7) - 3 })
      }
    }
    if (elapsed < COINS_MS) return
    this.coinsAt = null
    coins.visible = false
  }
}
