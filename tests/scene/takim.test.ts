import { Color, PerspectiveCamera, Scene, Texture } from 'three'
import { describe, expect, it } from 'vitest'
import { boardSets } from '@/scene/board-sets'
import { checkerSets } from '@/scene/checker-sets'
import { DiceLayer, dieGeometry, pipPlaces, type Flight } from '@/scene/dice'
import { diceSets, type DiceSet } from '@/scene/dice-sets'
import { ROLL_MS, throwPose, tumble, variationOf } from '@/scene/dice-motion'
import { sparkAt } from '@/scene/trail-kit'
import { sparksOf, traceMs, TrailLayer } from '@/scene/trails'
import { boardSetIds, checkerSetIds, diceSetIds } from '@/shop'

const luminance = (hex: string) => new Color(hex).toArray().reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i]!, 0)
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

describe('takım renkleri', () => {
  it.each(checkerSetIds)('%s: beyaz ve siyah taraf bir bakışta ayrılır', id => {
    const { A, B } = checkerSets[id].tones
    expect(luminance(A.body)).toBeGreaterThan(luminance(B.body))
    expect(contrast(A.body, B.body)).toBeGreaterThan(7)
  })

  it.each(diceSetIds)('%s: açık ve koyu zar ayrılır, benek iki tarafta da okunur', id => {
    const { A, B } = diceSets[id].tones
    expect(contrast(A.body, B.body)).toBeGreaterThan(3)
    expect(luminance(A.body)).toBeGreaterThan(luminance(B.body))
    for (const tone of [A, B]) expect(contrast(tone.body, tone.pip)).toBeGreaterThan(3)
  })

  it.each(boardSetIds)('%s: haneler birbirinden ve zeminden, üstlerindeki her pul da haneden ayrılır', id => {
    const { points, felt } = boardSets[id]
    const [odd, even] = points.map(point => point.tones.body) as [string, string]
    expect(contrast(odd, even)).toBeGreaterThan(2.5)
    for (const point of [odd, even]) {
      expect(contrast(point, felt.tones.body)).toBeGreaterThan(1.6)
      for (const set of checkerSetIds) {
        expect(contrast(checkerSets[set].tones.A.body, point), set).toBeGreaterThan(1.75)
        expect(contrast(checkerSets[set].tones.B.body, point), set).toBeGreaterThan(2.3)
      }
    }
  })

  it.each(boardSetIds)('%s: hane süsü ton üstüne tondur, beyaz pul orta bölmede de seçilir', id => {
    const { points, frame } = boardSets[id]
    for (const { tones } of points) {
      for (const tone of [tones.ink, tones.second]) expect(contrast(tone, tones.body)).toBeLessThan(1.35)
      expect(contrast(tones.line, tones.body)).toBeLessThan(1.8)
    }
    for (const set of checkerSetIds) expect(contrast(checkerSets[set].tones.A.body, frame.tones.body), set).toBeGreaterThan(1.3)
  })

  it('zarda 21 benek vardır', () => expect(pipPlaces()).toHaveLength(21))
})

describe('zar izi', () => {
  const flight: Flight = (index, elapsed) => (elapsed < 0 ? tumble(index, 400 + elapsed) : throwPose(index, 6, tumble(index, 400).rotation, elapsed, variationOf(3, index)))
  const trails = diceSetIds.map((id): [string, DiceSet['trail']] => [id, diceSets[id].trail])

  it.each(trails)('%s: kıvılcımlar aynı atışta aynıdır, keçenin altına inmez ve iz bitmeden söner', (_, trail) => {
    const sparks = sparksOf(trail, [0, 1], 3, flight)
    expect(sparks).toEqual(sparksOf(trail, [0, 1], 3, flight))
    expect(sparks).toHaveLength(trail.sparks.count)
    for (const spark of sparks) {
      expect(sparkAt(spark, spark.born - 1)).toBeNull()
      expect(sparkAt(spark, traceMs(trail))).toBeNull()
      for (let age = 0; age < spark.life; age += 40) {
        const seen = sparkAt(spark, spark.born + age)!
        expect(seen.position.y).toBeGreaterThan(0)
        expect(seen.strength).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('iz atışı geciktirmez, sönünce çizim durur, hareketsiz sonuçta hiç başlamaz', () => {
    const camera = new PerspectiveCamera()
    const skin = { geometry: dieGeometry('#ffffff', '#000000'), material: [] }
    const layer = new TrailLayer(new Scene(), new Texture())
    const dice = new DiceLayer(new Scene(), { A: skin, B: skin }, () => {}, layer)
    const step = (now: number) => {
      dice.update(now)
      layer.update(now, camera)
    }
    const trail = diceSets['zar-neon'].trail
    layer.wear('A', trail)

    dice.throw({ id: 1, dice: [6, 5], colors: ['A', 'A'] }, 0, 'uc')
    step(ROLL_MS)
    expect([dice.rolling, layer.moving]).toEqual([false, true])
    step(traceMs(trail))
    expect(layer.moving).toBe(false)

    dice.throw({ id: 2, dice: [3, 3], colors: ['A', 'A'] }, 0, 'koy')
    expect(layer.moving).toBe(false)
    // Takımı olmayan oyuncunun atışı iz bırakmaz.
    dice.throw({ id: 3, dice: [2, 1], colors: ['B', 'B'] }, 0, 'uc')
    expect(layer.moving).toBe(false)
  })
})
