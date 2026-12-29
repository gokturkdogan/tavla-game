import { Matrix4, Vector3, type Camera, type Object3D, type Texture } from 'three'
import type { Color as Side } from '@/game'
import type { CheckerPose } from './checkers'
import { CHECKER } from './layout'
import { hash } from './noise'
import { RibbonPart, RING_MS, RingPart, SAMPLES, SparkPart, waveAt, type Spark, type Trail } from './trail-kit'

// İz yalnız süstür: pulun yerini, uçuş süresini ve sırasını değiştirmez.

/** Uçan pulun önceden bilinen yolu. `strength` konuşun şiddetidir. */
export type CheckerFlight = { readonly side: Side; readonly start: number; readonly duration: number; readonly strength: number; readonly upright: boolean; readonly poseAt: (now: number) => CheckerPose }
export type CheckerTrace = {
  fly: (flight: CheckerFlight) => void
  /** Parmağın taşıdığı pulun o karedeki yeri. */
  drag: (side: Side, pose: CheckerPose, now: number) => void
  clear: () => void
}

/** Bir tarafın aynı anda sönmekte olan izleri: çift zarın dört hamlesi ve sürükleme. */
const RUNS = 5
const EDGE = CHECKER.radius * 0.82
/** Kıvılcımların bu kadarı yolda, kalanı konarken doğar. */
const STREAM = 0.5
/** Işığın pul kalkarken açılma ve konunca kapanma süresi. */
const [GLOW_IN, GLOW_OUT] = [50, 200]
/** Sürüklenen pul bu kadar yol alınca bir kıvılcım bırakır. */
const SPARK_STEP = 0.22
/** Dalganın en çok açılması. Kenardaki puldan çerçevenin dışına taşmaz. */
const WAVE = 0.4
/** Bundan kısa kıpırtı iz bırakmaz. */
const STILL = 0.012

/** Yolun bir noktası. `across` yola dik yatay yöndür, yan şeritler oradan çıkar. */
type Point = { readonly center: Vector3; readonly across: Vector3 }
type Run = {
  readonly at: (now: number) => Point
  readonly start: number
  /** Pulun durduğu an. Sürüklerken her hareketle ileri kayar. */
  land: number
  until: number
  /** Pulun çevresindeki ışığın duruşu, sönünce null. */
  halo: ((now: number) => CheckerPose) | null
  readonly wave: { readonly at: Vector3; readonly strength: number } | null
}
type Drag = { readonly run: Run; readonly path: (Point & { readonly at: number })[]; since: number; pose: CheckerPose }

const up = new Vector3(0, 1, 0)
const centerOf = ({ position, rotation }: CheckerPose) => new Vector3(0, CHECKER.height / 2, 0).applyQuaternion(rotation).add(position)
const acrossOf = (along: Vector3) => new Vector3(along.x, 0, along.z).cross(up).normalize()

/** Pul durduktan sonra izin sönmesine kadar geçen süre. */
export const fadeMs = ({ tail, sparks }: Trail): number => Math.max(tail, sparks.life, RING_MS, GLOW_OUT)

/** Uçan pulun kıvılcımları. Aynı uçuşta hep aynıdır. */
export function flightSparks({ sparks }: Trail, { start, duration, strength, poseAt }: CheckerFlight): Spark[] {
  const end = poseAt(start + duration)
  const seed = Math.round(end.position.x * 37 + end.position.z * 91)
  return Array.from({ length: sparks.count }, (_, i) => {
    const chance = (salt: number) => hash(i, seed, salt)
    const angle = chance(1) * 2 * Math.PI
    const streaming = i < sparks.count * STREAM
    const born = start + (streaming ? i / (sparks.count * STREAM) * duration : duration)
    const from = streaming ? centerOf(poseAt(born)) : centerOf(end)
    const push = streaming ? 0.4 : sparks.burst * strength * (0.45 + 0.75 * chance(3))
    return {
      born, from: from.add(new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(EDGE * (streaming ? 0.4 + 0.6 * chance(4) : 1))),
      speed: new Vector3(Math.cos(angle) * push, sparks.rise + (streaming ? 0 : sparks.burst * strength * (0.25 + 0.5 * chance(4))), Math.sin(angle) * push),
      life: sparks.life * (0.65 + 0.35 * chance(5)), size: sparks.size * (0.6 + 0.4 * chance(6)), color: Math.floor(chance(7) * sparks.colors.length), spin: (chance(8) - 0.5) * 9,
    }
  })
}

/** Bir tarafın pul izleri: şeritler, kıvılcımlar, konma dalgası ve pulun çevresindeki ışık. */
class Effect {
  readonly parts: readonly [RibbonPart, SparkPart, RingPart, RingPart]
  private readonly runs: (Run | null)[] = Array.from({ length: RUNS }, () => null)
  private sparks: Spark[] = []
  private held: Drag | null = null
  private nextRun = 0
  private nextSpark = 0

  constructor(readonly trail: Trail, glow: Texture) {
    this.parts = [
      new RibbonPart(trail.ribbons, RUNS), new SparkPart(trail.sparks, trail.sparks.count * RUNS, glow),
      new RingPart(trail.ring, RUNS, 'dalga'), new RingPart(trail.ring, RUNS, 'hale'),
    ]
  }

  get moving(): boolean {
    return this.runs.some(run => run !== null)
  }

  /** Yer kalmayınca en eski iz bırakılır. */
  private begin(run: Run): Run {
    this.runs[this.nextRun] = run
    this.nextRun = (this.nextRun + 1) % RUNS
    return run
  }

  private light(spark: Spark) {
    this.sparks[this.nextSpark] = spark
    this.nextSpark = (this.nextSpark + 1) % (this.trail.sparks.count * RUNS)
  }

  fly(flight: CheckerFlight) {
    const { start, duration, strength, upright, poseAt } = flight
    // Bırakılan pulun ışığı uçuşa geçer, sürükleme izi kendi kendine söner.
    if (this.held) this.held.run.halo = null
    this.held = null
    const land = start + duration
    const end = poseAt(land).position
    const across = acrossOf(end.clone().sub(poseAt(start).position))
    this.begin({
      at: now => ({ center: centerOf(poseAt(now)), across }), start, land, until: land + fadeMs(this.trail), halo: poseAt,
      // Toplama cebinin dar duvarları arasında dalga açılmaz.
      wave: upright ? null : { at: end, strength },
    })
    for (const spark of flightSparks(this.trail, flight)) this.light(spark)
  }

  drag(pose: CheckerPose, now: number) {
    const center = centerOf(pose)
    const { held } = this
    if (!held) {
      const path: Drag['path'] = [{ at: now, center, across: new Vector3() }]
      const drag: Drag = { path, since: 0, pose, run: this.begin({ at: at => pointAt(path, at), start: now, land: now, until: now + fadeMs(this.trail), halo: () => drag.pose, wave: null }) }
      this.held = drag
      return
    }
    held.pose = pose
    const { path, run } = held
    const last = path.at(-1)!
    const along = center.clone().sub(last.center)
    const length = along.length()
    if (length < STILL) return
    // Parmak bekledikten sonra kıpırdarsa iz beklediği yerden başlar.
    if (now - last.at > 40) path.push({ ...last, at: now - 16 })
    const wanted = acrossOf(along)
    const across = last.across.clone().lerp(wanted, 0.4)
    path.push({ at: now, center, across: across.lengthSq() < 0.01 ? wanted : across.normalize() })
    while (path.length > 2 && path[1]!.at < now - this.trail.tail) path.shift()
    run.land = now
    run.until = now + fadeMs(this.trail)
    for (held.since += length; held.since >= SPARK_STEP; held.since -= SPARK_STEP) this.light(this.dragSpark(last.center.clone().lerp(center, Math.random()), now))
  }

  private dragSpark(from: Vector3, now: number): Spark {
    const { colors, life, rise, size } = this.trail.sparks
    const angle = Math.random() * 2 * Math.PI
    const out = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    return {
      born: now, from: from.addScaledVector(out, EDGE * Math.random()), speed: out.clone().multiplyScalar(0.4).setY(rise),
      life: life * (0.65 + 0.35 * Math.random()), size: size * (0.6 + 0.4 * Math.random()), color: Math.floor(Math.random() * colors.length), spin: (Math.random() - 0.5) * 9,
    }
  }

  update(now: number, camera: Camera) {
    this.runs.forEach((run, i) => {
      if (!run || now < run.until) return
      if (this.held?.run === run) this.held = null
      this.runs[i] = null
    })
    if (!this.moving) return this.clear()
    const [ribbons, sparks, waves, halos] = this.parts
    for (const { mesh } of this.parts) mesh.visible = true
    const { tail } = this.trail
    ribbons.clear()
    this.runs.forEach((run, i) => {
      if (run && now >= run.start && now < run.land + tail) {
        const points = Array.from({ length: SAMPLES }, (_, k) => run.at(now - k * tail / (SAMPLES - 1)))
        ribbons.draw(i, now, camera, at => points.map(({ center, across }) => center.clone().addScaledVector(across, at * EDGE)))
      }
      const { reach, light } = run?.wave ? waveAt((now - run.land) / RING_MS, run.wave.strength, CHECKER.radius, WAVE * run.wave.strength) : { reach: 0, light: 0 }
      if (run?.wave && light > 0) matrix.makeScale(reach, 1, reach).setPosition(run.wave.at.x, run.wave.at.y + 0.014 + i * 0.001, run.wave.at.z)
      waves.put(i, matrix, light)
      const glow = run?.halo ? Math.min(1, (now - run.start) / GLOW_IN, 1 - (now - run.land) / GLOW_OUT) : 0
      if (run?.halo && glow > 0) {
        const pose = run.halo(now)
        matrix.compose(centerOf(pose), pose.rotation, size.setScalar(CHECKER.radius))
      }
      halos.put(i, matrix, glow)
    })
    sparks.draw(this.sparks, now, camera)
  }

  clear() {
    this.runs.fill(null)
    this.held = null
    this.sparks = []
    this.nextSpark = 0
    for (const { mesh } of this.parts) mesh.visible = false
  }

  dispose() {
    for (const part of this.parts) part.dispose()
  }
}

/** Kaydedilen yolun o andaki noktası. Uçların dışında en yakın uçta durur. */
function pointAt(path: Drag['path'], now: number): Point {
  const next = path.findIndex(({ at }) => at >= now)
  if (next <= 0) return next === 0 ? path[0]! : path.at(-1)!
  const [a, b] = [path[next - 1]!, path[next]!]
  const t = (now - a.at) / (b.at - a.at)
  return { center: a.center.clone().lerp(b.center, t), across: a.across.clone().lerp(b.across, t) }
}

const matrix = new Matrix4()
const size = new Vector3()

/** İki tarafın pul izleri. Takımı olmayan tarafın pulu iz bırakmaz. */
export class CheckerTrailLayer implements CheckerTrace {
  private readonly effects: Record<Side, Effect | null> = { A: null, B: null }

  /** `glow`: kıvılcımın yumuşak ışık lekesi. Çağıran bırakır. */
  constructor(private readonly parent: Object3D, private readonly glow: Texture) {}

  get moving(): boolean {
    return this.all.some(effect => effect.moving)
  }

  wear(side: Side, trail: Trail | null) {
    if ((this.effects[side]?.trail ?? null) === trail) return
    this.effects[side]?.dispose()
    const effect = trail && new Effect(trail, this.glow)
    this.effects[side] = effect
    if (effect) this.parent.add(...effect.parts.map(({ mesh }) => mesh))
  }

  fly(flight: CheckerFlight) {
    this.effects[flight.side]?.fly(flight)
  }

  drag(side: Side, pose: CheckerPose, now: number) {
    this.effects[side]?.drag(pose, now)
  }

  clear() {
    for (const effect of this.all) effect.clear()
  }

  update(now: number, camera: Camera) {
    for (const effect of this.all) if (effect.moving) effect.update(now, camera)
  }

  dispose() {
    for (const effect of this.all) effect.dispose()
  }

  private get all(): Effect[] {
    return [this.effects.A, this.effects.B].filter(effect => effect !== null)
  }
}
