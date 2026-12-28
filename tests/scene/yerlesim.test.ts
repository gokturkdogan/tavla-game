import { PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { initialBoard, type Board } from '@/game'
import { frameCamera, toPixels, type Frame, type View } from '@/scene/camera'
import { CHECKER, outer, placeCheckers, slotAxis, slotOf, TABLE, type Placement } from '@/scene/layout'
import { mirrorBoard, position } from '../game/yardimci'

const viewers = ['A', 'B'] as const
const boards: Record<string, Board> = {
  açılış: initialBoard,
  'iki 15 yığın': position({ 1: 15 }, { 24: 15 }),
  'karşılıklı 15 yığın': position({ 12: 15 }, { 13: 15 }),
  'dolu bar': position({ bar: 15 }, { bar: 15 }),
  'dolu cepler': position({}, { 24: 0 }),
  karışık: position({ bar: 7, 6: 6 }, { bar: 6, 19: 5 }),
}

/** Eksen hizalı kutu, iki pulun iç içe geçip geçmediğini denetler. */
const box = ({ x, y, z, upright }: Placement) => {
  const { radius: r, height: h } = CHECKER
  return upright ? { x: [x - r, x + r], y: [y, y + 2 * r], z: [z - h / 2, z + h / 2] } : { x: [x - r, x + r], y: [y, y + h], z: [z - r, z + r] }
}

describe('pul yerleşimi', () => {
  it.each(Object.entries(boards))('%s iki yönde de çakışmaz ve kendi bölmesinde kalır', (_, board) => {
    for (const viewer of viewers) {
      const { checkers } = placeCheckers(board, viewer)
      expect([checkers.A.length, checkers.B.length]).toEqual([15, 15])
      const boxes = [...checkers.A, ...checkers.B].map(box)
      const overlap = (a: number[], b: number[]) => Math.min(a[1]!, b[1]!) - Math.max(a[0]!, b[0]!) > 1e-9
      expect(boxes.flatMap((a, i) => boxes.slice(i + 1).filter(b => overlap(a.x, b.x) && overlap(a.y, b.y) && overlap(a.z, b.z)))).toEqual([])
      for (const { x, z } of boxes) {
        const [left, right] = [Math.abs(x[0]!), Math.abs(x[1]!)].sort((a, b) => a - b) as [number, number]
        const onBridge = right <= TABLE.wingStart
        const inWing = left >= TABLE.wingStart && right <= TABLE.wingEnd
        const inTray = x[0]! >= TABLE.trayStart && x[1]! <= TABLE.trayEnd
        expect(onBridge || inWing || inTray).toBe(true)
        expect(Math.max(-z[0]!, z[1]!)).toBeLessThanOrEqual(TABLE.halfDepth)
      }
    }
  })

  it('yalnız beşten büyük yığına sayı verir', () => {
    expect(placeCheckers(initialBoard, 'A').badges).toEqual([])
    expect(placeCheckers(boards['karışık']!, 'A').badges.map(badge => badge.count).sort()).toEqual([6, 6, 7])
  })

  it('iki oyuncunun evi ve cebi kendi yakın sağındadır', () => {
    expect(viewers.map(viewer => slotOf(viewer, viewer === 'A' ? 1 : 24))).toEqual([1, 1])
    expect(slotAxis(1)).toEqual({ x: expect.closeTo(6.13), side: 1 })
    expect([slotAxis(24).side, slotAxis(13).side, slotAxis(12).side]).toEqual([-1, -1, 1])
    expect(slotAxis(13).x).toBeCloseTo(slotAxis(12).x)
    const where = (list: Placement[]) => list.map(({ x, y, z, upright }) => ({ x, y, z, upright }))
      .sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y)
    const mirrored = placeCheckers(mirrorBoard(boards['karışık']!), 'B').checkers
    const own = placeCheckers(boards['karışık']!, 'A').checkers
    expect([where(mirrored.B), where(mirrored.A)]).toEqual([where(own.A), where(own.B)])
  })
})

describe('kamera', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 }
  const frames: [string, Frame][] = [
    ['320×568', { width: 320, height: 568, insets: { ...none, top: 56, bottom: 112 } }],
    ['390×844 çentik', { width: 390, height: 844, insets: { top: 47 + 56, right: 0, bottom: 34 + 112, left: 0 } }],
    ['844×390 yan kontrol', { width: 844, height: 390, insets: { top: 8, right: 180, bottom: 21, left: 59 } }],
    ['1440×900', { width: 1440, height: 900, insets: { ...none, right: 240 } }],
    ['kare', { width: 700, height: 700, insets: none }],
  ]

  it.each(frames.flatMap(([name, frame]) => (['capraz', 'dik'] as const).map((view): [string, View, Frame] => [name, view, frame])))(
    '%s %s bakışta tüm masayı boş alana sığdırır ve alanı doldurur', (_, view, frame) => {
      const camera = new PerspectiveCamera()
      frameCamera(camera, frame, view)
      const corners = [outer.left, outer.right].flatMap(x => [-outer.depth, outer.depth].flatMap(z =>
        [TABLE.bottom, TABLE.rimTop].map(y => toPixels(camera, frame, x, y, z))))
      const tops = Array.from({ length: 24 }, (_, i) => slotAxis(i + 1)).map(({ x, side }) => toPixels(camera, frame, x, 1.1, side * TABLE.halfDepth))
      const xs = [...corners, ...tops].map(point => point.x)
      const ys = [...corners, ...tops].map(point => point.y)
      const { insets, width, height } = frame
      const slack = [Math.min(...xs) - insets.left, width - insets.right - Math.max(...xs), Math.min(...ys) - insets.top, height - insets.bottom - Math.max(...ys)]
      expect(Math.min(...slack)).toBeGreaterThan(-0.01)
      // Bir eksende iki kenara da dayanır.
      expect(Math.min(slack[0]! + slack[1]!, slack[2]! + slack[3]!)).toBeLessThan(0.02 * Math.min(width, height))
    })

  it('en küçük telefonda haneler parmakla ayırt edilecek aralıktadır', () => {
    const [, frame] = frames[0]!
    const camera = new PerspectiveCamera()
    frameCamera(camera, frame, 'capraz')
    for (const [slot, side] of [[1, 1], [24, -1]] as const) {
      const a = toPixels(camera, frame, slotAxis(slot).x, 0, side * 3)
      const b = toPixels(camera, frame, slotAxis(slot).x - 1, 0, side * 3)
      expect(a.x - b.x).toBeGreaterThan(17)
    }
  })
})
