import { PerspectiveCamera } from 'three'
import { expect, test } from 'vitest'
import { frameCamera, glideCamera, toPixels, type Frame } from '@/scene/camera'
import { outer, TABLE } from '@/scene/layout'

const corners = [outer.left, outer.right].flatMap(x => [-outer.depth, outer.depth].map(z => [x, TABLE.rimTop, z] as const))
const screens = [
  { name: 'dikey', frame: { width: 390, height: 844, insets: { top: 56, right: 4, bottom: 240, left: 4 } }, box: { left: 0, top: 180, width: 390, height: 292.5 } },
  { name: 'yatay', frame: { width: 844, height: 390, insets: { top: 8, right: 240, bottom: 8, left: 8 } }, box: { left: 40, top: 60, width: 400, height: 300 } },
] satisfies { name: string; frame: Frame; box: object }[]

for (const { name, frame, box } of screens) {
  test(`${name}: masa görselin üstünde başlar, kendi yerinde biter ve ekrandan taşmaz`, () => {
    // `pnpm marka:masa` görseli bu kareyle çeker.
    const picture = { width: 640, height: 480, insets: { top: 32, right: 32, bottom: 32, left: 32 } }
    const [still, live, goal] = [new PerspectiveCamera(), new PerspectiveCamera(), new PerspectiveCamera()]
    frameCamera(still, picture, 'capraz')
    frameCamera(goal, frame, 'capraz')
    const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

    glideCamera(live, frame, 'capraz', box, 0)
    const scale = box.width / picture.width
    for (const corner of corners) {
      const printed = toPixels(still, picture, ...corner)
      expect(far(toPixels(live, frame, ...corner), { x: box.left + printed.x * scale, y: box.top + printed.y * scale })).toBeLessThan(4)
    }
    glideCamera(live, frame, 'capraz', box, 1)
    for (const corner of corners) expect(far(toPixels(live, frame, ...corner), toPixels(goal, frame, ...corner))).toBeLessThan(0.01)

    for (let progress = 0; progress <= 1; progress += 0.05) {
      glideCamera(live, frame, 'capraz', box, progress)
      for (const corner of corners) {
        const { x, y } = toPixels(live, frame, ...corner)
        expect(x > -1 && x < frame.width + 1 && y > -1 && y < frame.height + 1, `${progress}`).toBe(true)
      }
    }
  })
}
