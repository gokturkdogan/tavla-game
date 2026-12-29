import { Matrix4, Vector3, type Camera, type Object3D, type Texture } from 'three'
import type { Color as Side } from '@/game'
import type { Flight, Roll, Trace } from './dice'
import { DIE_SIZE, impacts, ROLL_MS } from './dice-motion'
import { hash } from './noise'
import { FLOOR, RibbonPart, RING_MS, RingPart, SAMPLES, SparkPart, waveAt, type Spark, type Trail } from './trail-kit'

// İz yalnız süstür: zarın önceden bilinen yolundan her an yeniden hesaplanır, durum biriktirmez ve atışı geciktirmez.

/** İz zarın kaç katı uzağındaki köşeden çekilir. */
const CORNER = DIE_SIZE * 0.52
/** Kıvılcımların bu kadarı düşüşte, kalanı çarpmalarda doğar. */
const STREAM = 0.55

/** Bir atışın bütün kıvılcımları. Aynı atışta hep aynıdır. */
export function sparksOf({ sparks }: Trail, dice: readonly (0 | 1)[], id: number, flight: Flight): Spark[] {
  return Array.from({ length: sparks.count }, (_, i) => {
    const chance = (salt: number) => hash(i, id % 9973, salt)
    const die = dice[i % dice.length]!
    const angle = chance(1) * 2 * Math.PI
    const streaming = i < sparks.count * STREAM
    const hits = impacts(die)
    const hit = hits[chance(2) < 0.68 ? 0 : 1]!
    const born = streaming ? i / (sparks.count * STREAM) * hits[2]!.at : hit.at
    const from = flight(die, born).position.clone()
    if (!streaming) from.y = FLOOR + 0.05
    const push = streaming ? 0.35 : sparks.burst * hit.strength * (0.45 + 0.75 * chance(3))
    return {
      born, from: from.add(new Vector3(Math.cos(angle), streaming ? chance(4) - 0.5 : 0, Math.sin(angle)).multiplyScalar(0.16)),
      speed: new Vector3(Math.cos(angle) * push, sparks.rise + (streaming ? 0 : sparks.burst * hit.strength * (0.3 + 0.7 * chance(4))), Math.sin(angle) * push),
      life: sparks.life * (0.65 + 0.35 * chance(5)), size: sparks.size * (0.6 + 0.4 * chance(6)), color: Math.floor(chance(7) * sparks.colors.length), spin: (chance(8) - 0.5) * 9,
    }
  })
}

/** Atış başlayınca son izin sönmesine kadar geçen süre. */
export const traceMs = ({ tail, sparks }: Trail): number => ROLL_MS + Math.max(tail, sparks.life, RING_MS)

/** Bir tarafın zar izi: şeritler, kıvılcımlar ve halkalar. */
class Effect {
  readonly parts: readonly [RibbonPart, SparkPart, RingPart]
  private sparks: Spark[] = []

  constructor(readonly trail: Trail, glow: Texture) {
    this.parts = [new RibbonPart(trail.ribbons, 2), new SparkPart(trail.sparks, trail.sparks.count, glow), new RingPart(trail.ring, 4, 'dalga')]
  }

  prepare(dice: readonly (0 | 1)[], id: number | null, flight: Flight) {
    this.sparks = id === null || dice.length === 0 ? [] : sparksOf(this.trail, dice, id, flight)
    for (const part of this.parts) part.mesh.visible = dice.length > 0 && (id !== null || part === this.parts[0])
  }

  update(dice: readonly (0 | 1)[], elapsed: number, flight: Flight, camera: Camera) {
    const [ribbons, sparks, rings] = this.parts
    ribbons.clear()
    dice.forEach((die, i) => {
      const poses = Array.from({ length: SAMPLES }, (_, k) => flight(die, elapsed - k * this.trail.tail / (SAMPLES - 1)))
      ribbons.draw(i, elapsed, camera, at => poses.map(({ position, rotation }) => new Vector3(at, at, at).multiplyScalar(CORNER).applyQuaternion(rotation).add(position)))
    })
    if (!sparks.mesh.visible) return
    sparks.draw(this.sparks, elapsed, camera)
    dice.forEach((die, i) => impacts(die).slice(0, 2).forEach(({ at, strength }, hit) => {
      const place = i * 2 + hit
      const { reach, light } = waveAt((elapsed - at) / RING_MS, strength, 0.25, 0.5 + 0.75 * strength)
      const { x, z } = flight(die, at).position
      rings.put(place, matrix.makeScale(reach, 1, reach).setPosition(x, 0.014 + place * 0.001, z), light)
    }))
  }

  dispose() {
    for (const part of this.parts) part.dispose()
  }
}

const matrix = new Matrix4()

/** İki tarafın zar izleri. Takımı olmayan tarafın izi yoktur. */
export class TrailLayer implements Trace {
  private readonly effects: Record<Side, Effect | null> = { A: null, B: null }
  private run: { dice: Record<Side, (0 | 1)[]>; at: number; flight: Flight; until: number } | null = null

  /** `glow`: kıvılcımın yumuşak ışık lekesi. Çağıran bırakır. */
  constructor(private readonly parent: Object3D, private readonly glow: Texture) {}

  get moving(): boolean {
    return this.run !== null
  }

  wear(side: Side, trail: Trail | null) {
    if (this.effects[side]?.trail === trail) return
    this.effects[side]?.dispose()
    const effect = trail && new Effect(trail, this.glow)
    this.effects[side] = effect
    if (effect) this.parent.add(...effect.parts.map(({ mesh }) => mesh))
    if (this.run) this.clear()
  }

  private begin(colors: readonly [Side, Side], now: number, flight: Flight, id: number | null) {
    const dice: Record<Side, (0 | 1)[]> = { A: [], B: [] }
    colors.forEach((side, i) => { if (this.effects[side]) dice[side].push(i as 0 | 1) })
    const worn = this.all.filter(([side]) => dice[side].length > 0)
    for (const [side, effect] of worn) effect.prepare(dice[side], id, flight)
    if (worn.length > 0) this.run = { dice, at: now, flight, until: id === null ? Infinity : now + Math.max(...worn.map(([, { trail }]) => traceMs(trail))) }
  }

  wait(colors: readonly [Side, Side], now: number, flight: Flight) {
    this.begin(colors, now, flight, null)
  }

  start({ colors, id }: Roll, now: number, flight: Flight) {
    this.begin(colors, now, flight, id)
  }

  clear() {
    this.run = null
    for (const [, effect] of this.all) for (const { mesh } of effect.parts) mesh.visible = false
  }

  update(now: number, camera: Camera) {
    if (!this.run) return
    if (now >= this.run.until) return this.clear()
    const { dice, at, flight } = this.run
    for (const [side, effect] of this.all) if (dice[side].length > 0) effect.update(dice[side], now - at, flight, camera)
  }

  dispose() {
    for (const [, effect] of this.all) effect.dispose()
  }

  private get all(): [Side, Effect][] {
    return (['A', 'B'] as const).flatMap(side => (this.effects[side] ? [[side, this.effects[side]] as [Side, Effect]] : []))
  }
}
