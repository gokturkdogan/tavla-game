import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Dice, Die } from '@/game'

// Zar atışı fizik değil, sonu belli bir harekettir. Üst yüz atıştan önce bilinir, hareket ona kesintisiz iner.

export const DIE_SIZE = 0.62
const HALF = DIE_SIZE / 2
const up = new Vector3(0, 1, 0)

/** Karşılıklı yüzlerin toplamı 7'dir. */
export const faceNormals: Record<Die, Vector3> = {
  1: new Vector3(0, 1, 0), 6: new Vector3(0, -1, 0),
  2: new Vector3(0, 0, 1), 5: new Vector3(0, 0, -1),
  3: new Vector3(1, 0, 0), 4: new Vector3(-1, 0, 0),
}
const faces = Object.entries(faceNormals).map(([value, normal]) => ({ value: Number(value) as Die, normal }))

/** Verilen yüzü yukarı getiren, ardından düşey eksende `yaw` kadar dönen duruş. */
export const faceUp = (value: Die, yaw: number): Quaternion =>
  new Quaternion().setFromAxisAngle(up, yaw).multiply(new Quaternion().setFromUnitVectors(faceNormals[value], up))

/** Tam yukarı bakan yüz, zar eğikse null. */
export function topFace(rotation: Quaternion): Die | null {
  return faces.find(({ normal }) => normal.clone().applyQuaternion(rotation).y > 0.9999)?.value ?? null
}

export type DiePose = { position: Vector3; rotation: Quaternion }

/** Dönen küpün merkezinden en alt noktasına uzaklık. Zar hiçbir anda keçeye girmez. */
export function reach(rotation: Quaternion): number {
  const { elements } = new Matrix4().makeRotationFromQuaternion(rotation)
  return HALF * (Math.abs(elements[1]!) + Math.abs(elements[5]!) + Math.abs(elements[9]!))
}

/**
 * İki zar sağ kanadın orta şeridinde kalır. Haneler en çok beş pul derinliğinde dolduğu için
 * bu şeride pul girmez, zarlar hareket boyunca hiçbir pulun içinden geçemez.
 */
const lanes = [
  { rest: new Vector3(2.7, 0, -0.14), travel: new Vector3(1.55, 0, 0.3), spin: new Vector3(0.35, 0.3, 1).normalize(), turns: 3, duration: 960, pace: 0.0125, yaw: 0.42 },
  { rest: new Vector3(4.5, 0, 0.16), travel: new Vector3(1.55, 0, -0.35), spin: new Vector3(-0.6, 0.2, 0.9).normalize(), turns: 2, duration: 1150, pace: 0.0098, yaw: -0.55 },
] as const
const DROP = 2.3
export const ROLL_MS = Math.max(...lanes.map(lane => lane.duration))

/** İlk düşüş ve giderek alçalan üç sekme. */
const bounces = [
  { from: 0.34, to: 0.64, height: 0.62 }, { from: 0.64, to: 0.85, height: 0.2 }, { from: 0.85, to: 1, height: 0.05 },
]
function lift(progress: number): number {
  if (progress < 0.34) return DROP * (1 - (progress / 0.34) ** 2)
  const bounce = bounces.find(({ to }) => progress <= to)
  if (!bounce) return 0
  const t = (progress - bounce.from) / (bounce.to - bounce.from)
  return 4 * bounce.height * t * (1 - t)
}

/** Zarın keçeye değdiği anlar ve şiddetleri. İki zarın süresi farklı olduğundan aralıklar düzensizdir. */
const strengths = [1, 0.55, 0.3, 0.14]
export const impacts = (index: 0 | 1): { at: number; strength: number }[] =>
  [0.34, ...bounces.map(({ to }) => to)].map((progress, i) => ({ at: progress * lanes[index].duration, strength: strengths[i]! }))

/** Sonuç beklenirken havada dönen zar. Yüz belli olmaz, süre sınırı yoktur. */
export function tumble(index: 0 | 1, elapsed: number): DiePose {
  const { rest, travel, spin, pace } = lanes[index]
  const rotation = new Quaternion().setFromAxisAngle(spin, elapsed * pace)
  return { position: rest.clone().add(travel).setY(DROP + reach(rotation)), rotation }
}

/** Atış başladıktan `elapsed` ms sonraki duruş. `start` zarın elden çıktığı andaki duruşudur. */
export function throwPose(index: 0 | 1, value: Die, start: Quaternion, elapsed: number, variation: number): DiePose {
  const { rest, travel, spin, turns, duration, yaw } = lanes[index]
  const progress = Math.min(1, Math.max(0, elapsed / duration))
  const left = (1 - progress) ** 3
  const goal = faceUp(value, yaw + variation)
  // Başta tam `start`, sonda tam `goal`. Tam turlar başta ve sonda birim dönüştür, arada kopukluk olmaz.
  const drift = new Quaternion().slerp(start.clone().multiply(goal.clone().invert()), left)
  const rotation = new Quaternion().setFromAxisAngle(spin, 2 * Math.PI * turns * left).multiply(drift).multiply(goal)
  return {
    position: rest.clone().addScaledVector(travel, (1 - progress) ** 2).setY(lift(progress) + reach(rotation)),
    rotation,
  }
}

/** Atış sırasına göre küçük, tekrarlanabilir duruş farkı. */
export const variationOf = (rollId: number, index: number): number => ((rollId * 37 + index * 61) % 100) / 100 * 0.5 - 0.25

export const restPoses = (dice: Dice, rollId: number): [DiePose, DiePose] => {
  const at = (index: 0 | 1) => throwPose(index, dice[index], new Quaternion(), Infinity, variationOf(rollId, index))
  return [at(0), at(1)]
}
