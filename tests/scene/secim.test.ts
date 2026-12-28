import { PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { initialBoard, type Board, type Color } from '@/game'
import { frameCamera, toPixels, type Frame, type View } from '@/scene/camera'
import { CHECKER, placeCheckers, slotAxis, slotOf, spotCenter, TABLE, type Spot } from '@/scene/layout'
import { boardsBetween } from '@/scene/path'
import { createPicker } from '@/scene/picking'
import { position } from '../game/yardimci'

const none = { top: 0, right: 0, bottom: 0, left: 0 }
const frames: [string, Frame][] = [
  ['320×568', { width: 320, height: 568, insets: { ...none, top: 56, bottom: 190 } }],
  ['390×844', { width: 390, height: 844, insets: { ...none, top: 100, bottom: 230 } }],
  ['844×390', { width: 844, height: 390, insets: { ...none, right: 200, left: 50 } }],
  ['1440×900', { width: 1440, height: 900, insets: { ...none, right: 240 } }],
]
const picker = createPicker()

function setup(frame: Frame, view: View, board: Board, viewer: Color) {
  const camera = new PerspectiveCamera()
  frameCamera(camera, frame, view)
  const placed = placeCheckers(board, viewer)
  return {
    placed,
    at: (x: number, y: number, z: number): Spot | null => {
      const pixel = toPixels(camera, frame, x, y, z)
      return picker.pick(camera, pixel.x / frame.width * 2 - 1, 1 - pixel.y / frame.height * 2, placed, viewer)
    },
  }
}

const cases = frames.flatMap(([name, frame]) => (['capraz', 'dik'] as const).flatMap(view =>
  (['A', 'B'] as const).map((viewer): [string, View, Color, Frame] => [name, view, viewer, frame])))
const empty = position({}, {})

describe('ekrandan yer seçimi', () => {
  it.each(cases)('%s %s, %s gözünden 24 hane, barlar ve cepler doğru eşleşir', (_, view, viewer, frame) => {
    for (const board of [empty, initialBoard]) {
      const { at } = setup(frame, view, board, viewer)
      const wrong: string[] = []
      for (let point = 1; point <= 24; point++) {
        const { x, side } = slotAxis(slotOf(viewer, point))
        // Hanenin ortası, ucu ve kenara yakın dibi.
        for (const z of [3.6, 1.3, TABLE.halfDepth - 0.3]) {
          const spot = at(x, 0.02, side * z)
          // Dizili tahtada önde duran pul arkadaki şeridin ortasını örtebilir, uçlar hep açıktır.
          if (spot !== point && (board === empty || z === 1.3)) wrong.push(`${point} → ${spot} (z ${z})`)
        }
      }
      for (const spot of ['barA', 'barB', 'offA', 'offB'] as const) {
        const { x, y, z } = spotCenter(viewer, spot)
        if (at(x, y, z) !== spot) wrong.push(`${spot} → ${at(x, y, z)}`)
      }
      expect(wrong).toEqual([])
    }
  })

  it.each(cases)('%s %s, %s gözünden görünen her pulun üst yüzü kendi yerini verir', (_, view, viewer, frame) => {
    const board = position({ 13: 8, 6: 5, bar: 2 }, { 12: 3, 19: 7, bar: 1, 1: 1 })
    const { placed, at } = setup(frame, view, board, viewer)
    const all = [...placed.checkers.A, ...placed.checkers.B]
    const covered = (p: (typeof all)[number]) => all.some(q => q.spot === p.spot && q.x === p.x && q.z === p.z && q.y > p.y)
    const wrong = all.filter(p => !p.upright && !covered(p)).flatMap(p =>
      [[0, 0], [-0.7, 0], [0.7, 0], [0, -0.7]].flatMap(([dx, dz]) => {
        const spot = at(p.x + dx! * CHECKER.radius, p.y + CHECKER.height, p.z + dz! * CHECKER.radius)
        return spot === p.spot ? [] : [`${p.spot} → ${spot}`]
      }))
    expect(wrong).toEqual([])
  })

  it('masanın dışı ve orta şerit boştur', () => {
    const { at } = setup(frames[3]![1], 'capraz', initialBoard, 'A')
    expect([at(-9.5, 0, 0), at(3, 0, 0), at(0, 0, 9)]).toEqual([null, null, null])
  })
})

describe('tahta geçişleri', () => {
  const [a, b, c, d] = [1, 2, 3, 4].map(point => position({ [point]: 1 }, { 24: 1 })) as [Board, Board, Board, Board]

  it('ileri adımları sırayla, geri almayı tersine izler', () => {
    expect(boardsBetween([a], [a, b, c])).toEqual([b, c])
    expect(boardsBetween([a, b], [a, b, c])).toEqual([c])
    expect(boardsBetween([a, b, c], [a])).toEqual([b, a])
    expect(boardsBetween([a, b, c], [a, b, structuredClone(c)])).toEqual([])
  })

  it('bilinmeyen tahtada doğrudan sona gider', () => {
    expect(boardsBetween([a, b], [c, d])).toEqual([d])
  })
})
