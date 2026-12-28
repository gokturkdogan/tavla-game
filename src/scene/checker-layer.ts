import { DynamicDrawUsage, type InstancedMesh, Vector3 } from 'three'
import { colors, type Color as Side } from '@/game'
import { checkerPose, contactMatrix, poseMatrix, type CheckerPose } from './checkers'
import { CHECKER, TABLE, type Placement, type Placements, type Spot } from './layout'

type Flight = { side: Side; from: CheckerPose; to: Placement; start: number; duration: number; arc: number }

/** Bundan çok pul birden yer değiştiriyorsa bu bir hamle değil, yeni bir tahtadır. */
const MAX_FLIGHTS = 3
const smooth = (t: number) => t * t * (3 - 2 * t)
/** Dik kalkıp dik inen yay, pul yanındakinin içinden geçmeden havalanır. */
const rise = (t: number) => 1 - (2 * t - 1) ** 4
const isBar = (spot: Spot) => spot === 'barA' || spot === 'barB'
const keyOf = ({ x, y, z }: Placement) => `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`

/** 30 pulun yerleri, uçuşları, kaldırılması ve sürüklenmesi. */
export class CheckerLayer {
  placed: Placements = { checkers: { A: [], B: [] }, badges: [] }
  private flights: Flight[] = []
  private held: { side: Side; placement: Placement; at: Vector3 | null } | null = null

  constructor(private readonly meshes: Record<Side, InstancedMesh>, private readonly contacts: InstancedMesh) {
    for (const mesh of [meshes.A, meshes.B, contacts]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.frustumCulled = false
    }
  }

  get moving(): boolean {
    return this.flights.length > 0
  }

  /** Yerin en üstteki pulu, taşınan pul her zaman budur. */
  top(side: Side, spot: Spot): Placement | null {
    return this.placed.checkers[side].findLast(placement => placement.spot === spot) ?? null
  }

  private poseNow(side: Side, placement: Placement, now: number): CheckerPose {
    const pose = checkerPose(placement)
    if (this.held?.placement === placement) {
      if (this.held.at) pose.position.copy(this.held.at)
      else pose.position.y += 0.2
      return pose
    }
    const flight = this.flights.find(({ to }) => to === placement)
    if (!flight) return pose
    const t = smooth(Math.min(1, Math.max(0, (now - flight.start) / flight.duration)))
    return {
      position: flight.from.position.clone().lerp(pose.position, t).add(new Vector3(0, flight.arc * rise(t), 0)),
      rotation: flight.from.rotation.clone().slerp(pose.rotation, t),
    }
  }

  private fly(side: Side, from: CheckerPose, to: Placement, start: number): Flight {
    const target = checkerPose(to).position
    const distance = Math.hypot(target.x - from.position.x, target.z - from.position.z)
    // Karşı sıraya geçen pul orta şeritteki zarların üstünden aşar.
    const crossing = from.position.z * target.z < 0 ? 0.4 : 0
    return { side, from, to, start, duration: Math.min(280, 160 + distance * 11), arc: 0.52 + 0.03 * distance + crossing }
  }

  /** Yeni yerleşime geçer. Yalnız yeri değişen pullar uçar, kırılan pul kıran pul inerken kalkar. */
  show(next: Placements, now: number, animate: boolean) {
    const flights: Flight[] = []
    const toBar: Flight[] = []
    const fromBar: Flight[] = []
    for (const side of colors) {
      const before = this.placed.checkers[side]
      const after = next.checkers[side]
      const known = new Map(before.map(placement => [keyOf(placement), placement]))
      const arriving = after.filter(placement => !known.delete(keyOf(placement)))
      const leaving = [...known.values()]
      arriving.forEach((to, i) => {
        const from = leaving[i]
        if (!from) return
        const flight = this.fly(side, this.poseNow(side, from, now), to, now)
        flights.push(flight)
        if (isBar(to.spot)) toBar.push(flight)
        else if (isBar(from.spot)) fromBar.push(flight)
      })
    }
    // Kırma iki harekettir: kıran pul yaklaşınca kırılan kalkar. Geri alırken de sıra korunur.
    const second = toBar[0] ?? fromBar[0]
    const first = flights.find(flight => flight.side !== second?.side)
    if (second && first) second.start += first.duration * 0.55
    this.placed = next
    this.held = null
    this.flights = animate && flights.length <= MAX_FLIGHTS ? flights : []
  }

  /** Seçilen pulu yerinde hafifçe kaldırır. */
  raise(side: Side, spot: Spot | null) {
    if (this.held?.at) return
    const placement = spot === null ? null : this.top(side, spot)
    this.held = placement && { side, placement, at: null }
  }

  drag(side: Side, spot: Spot, at: Vector3): boolean {
    const placement = this.held?.at ? this.held.placement : this.top(side, spot)
    if (!placement) return false
    this.held = { side, placement, at }
    return true
  }

  get dragged(): Placement | null {
    return this.held?.at ? this.held.placement : null
  }

  /** Sürüklenen pulu bulunduğu yerden eski yerine uçurur. */
  release(now: number, animate: boolean) {
    if (!this.held?.at) return
    const { side, placement } = this.held
    const from = this.poseNow(side, placement, now)
    this.held = null
    if (animate) this.flights.push(this.fly(side, from, placement, now))
  }

  update(now: number) {
    this.flights = this.flights.filter(({ start, duration }) => now < start + duration)
    const busy = new Set<Placement>(this.flights.map(({ to }) => to))
    if (this.held) busy.add(this.held.placement)
    let grounded = 0
    for (const side of colors) {
      this.placed.checkers[side].forEach((placement, i) => {
        this.meshes[side].setMatrixAt(i, poseMatrix(this.poseNow(side, placement, now)))
        const onSurface = placement.y <= TABLE.inlay || (placement.y >= TABLE.rimTop && placement.y < TABLE.rimTop + CHECKER.height / 2)
        if (onSurface && !busy.has(placement)) this.contacts.setMatrixAt(grounded++, contactMatrix(placement))
      })
      this.meshes[side].instanceMatrix.needsUpdate = true
    }
    this.contacts.count = grounded
    this.contacts.instanceMatrix.needsUpdate = true
  }
}
