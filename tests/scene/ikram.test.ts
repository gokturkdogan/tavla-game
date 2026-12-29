import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { frameCamera, toPixels, type Frame } from '@/scene/camera'
import { outer, slotAxis, slotOf, TABLE } from '@/scene/layout'
import { gainSpot, labelPose, spread } from '@/scene/rewards'
import { finishes } from '@/scene/treat-kit'
import { TREAT_RADIUS, treatParts } from '@/scene/treat-models'
import { arrangements, DROP_MS, dropPose, LEAVE_MS, leavePose, treatCorners, treatHeight, treatSpot } from '@/scene/treats'
import { HOOKAH_SLOT, isHookah, treatIds } from '@/shop'

const viewers = ['A', 'B'] as const
const seats = ['A', 'B'] as const
const places = seats.flatMap(seat => [0, 1, 2, HOOKAH_SLOT].map(slot => ({ seat, slot })))

describe('ikramların yeri', () => {
  it.each(arrangements.flatMap(arrangement => viewers.map(viewer => [arrangement, viewer] as const)))('%s dizilişte %s için tahtaya ve birbirine değmez', (arrangement, viewer) => {
    const spots = places.map(place => treatSpot(viewer, place, arrangement))
    for (const { x, z, scale } of spots) {
      const reach = TREAT_RADIUS * scale
      expect(Math.max(outer.left - (x + reach), x - reach - outer.right, Math.abs(z) - reach - outer.depth)).toBeGreaterThan(0)
    }
    const near = spots.flatMap((a, i) => spots.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z) - TREAT_RADIUS * (a.scale + b.scale)))
    expect(Math.min(...near)).toBeGreaterThan(-0.05)
  })

  it('kendi ikramı bakana yakın, rakibinki uzaktadır', () => {
    for (const arrangement of arrangements) for (const viewer of viewers) for (const { seat, slot } of places) {
      expect(Math.sign(treatSpot(viewer, { seat, slot }, arrangement).z)).toBe(seat === viewer ? 1 : -1)
    }
  })

  const none = { top: 0, right: 0, bottom: 0, left: 0 }
  const frames: [string, Frame][] = [
    ['320×568', { width: 320, height: 568, insets: { ...none, top: 56, bottom: 112 } }],
    ['844×390', { width: 844, height: 390, insets: { top: 8, right: 180, bottom: 21, left: 59 } }],
  ]
  it.each(frames.flatMap(([name, frame]) => viewers.map(viewer => [name, viewer, frame] as const)))('%s ekranda %s için bütün yerler kadrajdadır', (_, viewer, frame) => {
    const full = places.map(treat => ({ treat, weight: 1 }))
    for (const arrangement of arrangements) {
      const camera = new PerspectiveCamera()
      frameCamera(camera, frame, 'capraz', treatCorners(viewer, full, arrangement))
      for (const place of places) {
        const { x, z, scale } = treatSpot(viewer, place, arrangement)
        for (const up of [0, treatHeight(place.slot) * scale]) {
          const spot = toPixels(camera, frame, x, TABLE.bottom + up, z)
          expect(spot.x).toBeGreaterThan(frame.insets.left)
          expect(spot.x).toBeLessThan(frame.width - frame.insets.right)
          expect(spot.y).toBeGreaterThan(frame.insets.top)
          expect(spot.y).toBeLessThan(frame.height - frame.insets.bottom)
        }
      }
    }
  })

  it('yer açılırken kadraj masanın kenarından başlar', () => {
    const inside = (corner: Vector3) => corner.x >= outer.left && corner.x <= outer.right && Math.abs(corner.z) <= outer.depth
    for (const arrangement of arrangements) {
      expect(treatCorners('A', places.map(treat => ({ treat, weight: 0 })), arrangement).every(inside)).toBe(true)
    }
  })
})

describe('ikram modelleri', () => {
  it.each(treatIds)('%s yerine sığar, tablanın altına inmez', id => {
    const parts = treatParts(id)
    const boxes = finishes.flatMap(finish => {
      parts[finish]?.computeBoundingBox()
      return parts[finish]?.boundingBox ?? []
    })
    expect(boxes.length).toBeGreaterThan(0)
    expect(Math.min(...boxes.map(({ min }) => min.y))).toBeGreaterThan(-0.02)
    expect(Math.max(...boxes.map(({ max }) => max.y))).toBeLessThanOrEqual(treatHeight(isHookah(id) ? HOOKAH_SLOT : 0) + 0.01)
    // Köşeler değil gövde dairesel yere sığar.
    const reach = Math.max(...finishes.flatMap(finish => {
      const position = parts[finish]?.attributes.position
      return position ? Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getZ(i))) : []
    }).reduce<number[]>((most, value) => (value > most[0]! ? [value] : most), [0]))
    expect(reach).toBeLessThanOrEqual(TREAT_RADIUS + 0.03)
  })
})

describe('ikramın inişi', () => {
  it('yukarıdan başlar, tablanın altına geçmez ve düz durur', () => {
    expect(dropPose(0).height).toBeGreaterThan(5)
    for (let ms = 0; ms <= DROP_MS + 100; ms += 10) expect(dropPose(ms).height).toBeGreaterThanOrEqual(0)
    const { height, turn, tilt, squash } = dropPose(DROP_MS + 600)
    expect([height, turn, tilt]).toEqual([0, -0, 0].map(value => expect.closeTo(value, 6)))
    expect(squash).toBeCloseTo(1, 3)
  })

  it('kareler arasında sıçramaz', () => {
    for (let ms = 0; ms < DROP_MS; ms += 4) expect(Math.abs(dropPose(ms + 4).height - dropPose(ms).height)).toBeLessThan(0.2)
  })
})

describe('eski ikramın kaldırılması', () => {
  it('yerinden başlar, yükselir ve küçülerek kaybolur', () => {
    expect(leavePose(0)).toEqual({ height: 0, size: 1 })
    expect(leavePose(LEAVE_MS / 2).height).toBeGreaterThan(0)
    expect(leavePose(LEAVE_MS).size).toBe(0)
  })
})

describe('kazanç yazıları', () => {
  it('hane kazancı iki oyuncu için de kendi hanesinin üstündedir', () => {
    for (const viewer of viewers) for (let point = 1; point <= 24; point++) {
      const { x, side } = slotAxis(slotOf(viewer, point))
      const spot = gainSpot(viewer, { kind: 'kapi', player: 'A', point })
      expect(spot.x).toBeCloseTo(x)
      expect(Math.sign(spot.z)).toBe(side)
    }
    // Herkes kendi evini önünde görür, aynı hane karşı koltukta öbür sıradadır.
    const [a, b] = viewers.map(viewer => gainSpot(viewer, { kind: 'kirma', player: 'A', point: 5 })) as [Vector3, Vector3]
    expect([a.x, a.z]).toEqual([expect.closeTo(b.x), expect.closeTo(-b.z)])
  })

  it('toplanan pulun yazısı toplayanın cebindedir', () => {
    for (const viewer of viewers) for (const player of seats) {
      expect(Math.sign(gainSpot(viewer, { kind: 'pul', player, point: null }).z)).toBe(player === viewer ? 1 : -1)
    }
  })

  it('aynı yerdeki yazılar üst üste binmez ve masanın yanından taşmaz', () => {
    const size = { width: 3, height: 1.3 }
    const edge = slotAxis(1).x
    const spots = spread([edge, edge, edge - 1].map(x => ({ at: new Vector3(x, 1.4, 3.4), ...size })))
    for (const [i, a] of spots.entries()) {
      expect(a.x + size.width / 2).toBeLessThanOrEqual(outer.right + 1e-9)
      expect(a.x - size.width / 2).toBeGreaterThanOrEqual(outer.left - 1e-9)
      for (const b of spots.slice(i + 1)) expect(Math.abs(a.x - b.x) >= size.width || Math.abs(a.z - b.z) >= size.height).toBe(true)
    }
  })

  it('yazı açılır, ömrü bitince kaybolur ve arkasını hiç göstermez', () => {
    const life = 1_900
    expect(labelPose(0, life).scale).toBeCloseTo(0)
    expect(labelPose(700, life).scale).toBeCloseTo(1)
    expect(labelPose(life, life).scale).toBeCloseTo(0)
    for (let ms = 0; ms <= life; ms += 20) {
      const { scale, spin } = labelPose(ms, life)
      expect(scale).toBeGreaterThanOrEqual(0)
      expect(Math.abs(spin)).toBeLessThan(Math.PI / 2)
    }
  })
})
