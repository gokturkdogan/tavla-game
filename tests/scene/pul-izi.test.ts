import { InstancedMesh, PerspectiveCamera, Scene, Texture, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { initialBoard, playSteps, type Board, type Dice } from '@/game'
import { CheckerLayer } from '@/scene/checker-layer'
import { checkerSets, type CheckerSet } from '@/scene/checker-sets'
import { CheckerTrailLayer, fadeMs, flightSparks, type CheckerFlight } from '@/scene/checker-trails'
import { placeCheckers } from '@/scene/layout'
import { sparkAt } from '@/scene/trail-kit'
import { checkerSetIds } from '@/shop'

const { trail } = checkerSets['pul-neon']
const camera = new PerspectiveCamera()
const moved = (() => {
  const start = playSteps(initialBoard, 'A', [6, 1] as unknown as Dice, [])
  if (!start.ok) throw new Error('hamle yok')
  const next = playSteps(initialBoard, 'A', [6, 1] as unknown as Dice, [start.draft.next[0]!])
  if (!next.ok) throw new Error('hamle yok')
  return next.draft.board
})()

function table(side: 'A' | 'B' | null) {
  const mesh = (count: number) => new InstancedMesh(undefined, undefined, count)
  const scene = new Scene()
  const glow = new CheckerTrailLayer(scene, new Texture())
  const pulls = new CheckerLayer({ A: mesh(15), B: mesh(15) }, mesh(30), () => {}, glow)
  if (side) glow.wear(side, trail)
  const show = (board: Board, now: number, mode: 'uc' | 'koy' | 'kur') => pulls.show(placeCheckers(board, 'A'), now, mode)
  show(initialBoard, 0, 'kur')
  const step = (now: number) => {
    pulls.update(now)
    glow.update(now, camera)
  }
  return { glow, pulls, scene, show, step }
}

describe('pul izi', () => {
  const trails = checkerSetIds.map((id): [string, CheckerSet['trail']] => [id, checkerSets[id].trail])

  it.each(trails)('%s: kıvılcımlar aynı uçuşta aynıdır, keçenin altına inmez ve iz bitmeden söner', (_, worn) => {
    const flights: CheckerFlight[] = []
    const mesh = (count: number) => new InstancedMesh(undefined, undefined, count)
    const pulls = new CheckerLayer({ A: mesh(15), B: mesh(15) }, mesh(30), () => {}, { fly: flight => flights.push(flight), drag: () => {}, clear: () => {} })
    pulls.show(placeCheckers(initialBoard, 'A'), 0, 'kur')
    pulls.show(placeCheckers(moved, 'A'), 0, 'uc')
    expect(flights).toHaveLength(1)
    const sparks = flightSparks(worn, flights[0]!)
    expect(sparks).toEqual(flightSparks(worn, flights[0]!))
    for (const spark of sparks) {
      expect(sparkAt(spark, spark.born - 1)).toBeNull()
      expect(sparkAt(spark, flights[0]!.duration + fadeMs(worn))).toBeNull()
      for (let age = 0; age < spark.life; age += 40) expect(sparkAt(spark, spark.born + age)!.position.y).toBeGreaterThan(0)
    }
  })

  it('iz pulu bekletmez, sönünce çizim durur', () => {
    const { glow, pulls, scene, show, step } = table('A')
    show(moved, 0, 'uc')
    step(290)
    expect([pulls.moving, glow.moving]).toEqual([false, true])
    expect(scene.children.every(({ visible }) => visible)).toBe(true)
    step(290 + fadeMs(trail))
    expect(glow.moving).toBe(false)
    expect(scene.children.some(({ visible }) => visible)).toBe(false)
  })

  it('hareketsiz geçişte, yeni tahtada ve takımı olmayan oyuncuda iz yoktur', () => {
    const still = table('A')
    still.show(moved, 0, 'koy')
    expect(still.glow.moving).toBe(false)
    still.show(initialBoard, 0, 'uc')
    expect(still.glow.moving).toBe(true)
    still.show(moved, 10, 'kur')
    expect(still.glow.moving).toBe(false)

    const plain = table('B')
    plain.show(moved, 0, 'uc')
    expect(plain.glow.moving).toBe(false)
  })

  it('sürüklenen pul iz bırakır, bekleyince iz söner, bırakılınca uçuşla sürer', () => {
    const { glow, pulls, step } = table('A')
    for (let i = 0; i <= 10; i++) {
      pulls.drag('A', 8, new Vector3(i * 0.3, 0.7, 1))
      step(i * 16)
    }
    expect(glow.moving).toBe(true)
    step(160 + fadeMs(trail))
    expect([glow.moving, pulls.dragged !== null]).toEqual([false, true])

    pulls.drag('A', 8, new Vector3(4, 0.7, 1))
    step(2000)
    expect(glow.moving).toBe(true)
    pulls.release(2010, true)
    step(2400)
    expect([pulls.moving, glow.moving]).toEqual([false, true])
    step(3500)
    expect(glow.moving).toBe(false)
  })

  it('azaltılmış harekette sürüklenen pul iz bırakmaz', () => {
    const { glow, pulls, step } = table('A')
    for (let i = 0; i <= 5; i++) {
      pulls.drag('A', 8, new Vector3(i * 0.3, 0.7, 1), false)
      step(i * 16)
    }
    expect(glow.moving).toBe(false)
  })
})
