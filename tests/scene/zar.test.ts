import { Quaternion, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import type { Die } from '@/game'
import { dieGeometry } from '@/scene/dice'
import { DIE_SIZE, faceNormals, reach, restPoses, ROLL_MS, throwPose, topFace, tumble, variationOf } from '@/scene/dice-motion'
import { CHECKER, placeCheckers, TABLE } from '@/scene/layout'
import { position } from '../game/yardimci'

const values = [1, 2, 3, 4, 5, 6] as const
const pairs = values.flatMap(a => values.map((b): [Die, Die] => [a, b]))
const corner = DIE_SIZE / 2 * Math.sqrt(3)

it('karşılıklı yüzler 7 eder', () => {
  expect(values.filter(value => faceNormals[value].clone().add(faceNormals[(7 - value) as Die]).length() > 1e-9)).toEqual([])
})

it('36 çiftin hepsinde üst yüz motorun verdiği sayıdır', () => {
  const wrong = pairs.flatMap((dice, id) => [id, id + 100].flatMap(rollId => {
    const top = restPoses(dice, rollId).map(pose => topFace(pose.rotation))
    const thrown = ([0, 1] as const).map(i => topFace(throwPose(i, dice[i], tumble(i, 640).rotation, ROLL_MS, variationOf(rollId, i)).rotation))
    return `${top}` === `${dice}` && `${thrown}` === `${dice}` ? [] : [`${dice} → ${top} / ${thrown}`]
  }))
  expect(wrong).toEqual([])
})

describe('atış yolu', () => {
  const frames = Array.from({ length: Math.ceil(ROLL_MS / 8) + 2 }, (_, i) => i * 8)
  const path = (dice: [Die, Die], rollId: number, wait: number) => frames.map(ms =>
    ([0, 1] as const).map(i => throwPose(i, dice[i], tumble(i, wait).rotation, ms, variationOf(rollId, i))))

  it('keçeye girmez, orta şeritten ve sağ kanattan çıkmaz, iki zar çarpışmaz', () => {
    const problems = new Set<string>()
    pairs.forEach((dice, id) => path(dice, id, id * 90).forEach(([first, second]) => {
      for (const { position: at, rotation } of [first!, second!]) {
        if (at.y - reach(rotation) < -1e-6) problems.add(`${dice} keçe`)
        if (at.x - corner < TABLE.wingStart || at.x + corner > TABLE.wingEnd) problems.add(`${dice} kanat`)
        if (Math.abs(at.z) + corner > 1.08) problems.add(`${dice} şerit`)
      }
      if (first!.position.distanceTo(second!.position) < 2 * corner) problems.add(`${dice} çarpışma`)
    }))
    expect([...problems]).toEqual([])
  })

  it('dolu hanelerin pulları orta şeride girmez', () => {
    const { checkers } = placeCheckers(position({ 1: 5, 3: 5, 6: 5 }, { 24: 5, 22: 5, 19: 5 }), 'A')
    expect(Math.min(...[...checkers.A, ...checkers.B].map(({ z }) => Math.abs(z) - CHECKER.radius))).toBeGreaterThan(1.079)
  })

  it('havada beklemeden sonuca geçiş ve hareketin tamamı kesintisizdir', () => {
    let widest = 0
    let farthest = 0
    for (const [id, dice] of pairs.entries()) {
      const held = ([0, 1] as const).map(i => tumble(i, id * 90))
      const [start] = path(dice, id, id * 90)
      start!.forEach((pose, i) => {
        expect(pose.rotation.angleTo(held[i]!.rotation)).toBeLessThan(1e-3)
        expect(pose.position.distanceTo(held[i]!.position)).toBeLessThan(1e-3)
      })
      path(dice, id, id * 90).reduce((previous, next) => {
        next.forEach((pose, i) => {
          widest = Math.max(widest, pose.rotation.angleTo(previous[i]!.rotation))
          farthest = Math.max(farthest, pose.position.distanceTo(previous[i]!.position))
        })
        return next
      })
    }
    // 8 ms'lik iki kare arasında en çok yaklaşık 35 derece ve çeyrek hane.
    expect(widest).toBeLessThan(0.62)
    expect(farthest).toBeLessThan(0.25)
  })

  it('iki zar farklı hızda döner ve farklı anda durur', () => {
    const settled = ([0, 1] as const).map(i => frames.find(ms => {
      const pose = throwPose(i, 4, new Quaternion(), ms, 0)
      return pose.rotation.angleTo(throwPose(i, 4, new Quaternion(), Infinity, 0).rotation) < 1e-3
    })!)
    expect(settled[1]! - settled[0]!).toBeGreaterThan(80)
  })
})

it('geometride her yüz kendi sayısı kadar benek taşır', () => {
  const geometry = dieGeometry('#ffffff', '#000000')
  const { position, color } = geometry.attributes
  const pips = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  for (let i = 0; i < position!.count; i++) {
    if (color!.getX(i) > 0.5) continue
    const at = new Vector3().fromBufferAttribute(position!, i)
    for (const [value, normal] of Object.entries(faceNormals)) if (at.dot(normal) > DIE_SIZE / 2) pips[Number(value) as Die]++
  }
  // Tek benekli yüz, bir beneğin köşe sayısını verir.
  expect(Object.values(pips).map(count => count / pips[1])).toEqual([1, 2, 3, 4, 5, 6])
})
