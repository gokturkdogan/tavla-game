import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { colors, initialBoard, playSteps, type Board, type Color, type Dice, type Die } from '@/game'
import { previewBoards } from '@/app/onizleme/masa/boards'
import { CheckerLayer } from '@/scene/checker-layer'
import { DIE_SIZE, restPoses } from '@/scene/dice-motion'
import { CHECKER, placeCheckers } from '@/scene/layout'

const layer = () => {
  const mesh = (count: number) => new InstancedMesh(undefined, undefined, count)
  const meshes = { A: mesh(15), B: mesh(15) }
  return { layer: new CheckerLayer(meshes, mesh(30)), meshes }
}
type Pose = { color: Color; at: Vector3; upright: boolean }
function poses(meshes: Record<Color, InstancedMesh>): Pose[] {
  const matrix = new Matrix4()
  return colors.flatMap(color => Array.from({ length: 15 }, (_, i) => {
    meshes[color].getMatrixAt(i, matrix)
    const [at, turn] = [new Vector3(), new Quaternion()]
    matrix.decompose(at, turn, new Vector3())
    return { color, at, upright: new Vector3(0, 1, 0).applyQuaternion(turn).y < 0.99 }
  }))
}
/** İki yatık pulun iç içe geçme derinliği. */
function overlap(a: Pose, b: Pose): number {
  if (a.upright || b.upright) return 0
  const across = 2 * CHECKER.radius - Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z)
  const down = CHECKER.height - Math.abs(a.at.y - b.at.y)
  return Math.max(0, Math.min(across, down))
}

const dice = Array.from({ length: 6 }, (_, i) => [i + 1, (i + 1) % 6 + 1] as unknown as Dice)
const starts: [string, Board][] = [['acilis', initialBoard], ...['kirik', 'toplama'].map(id => [id, previewBoards[id]!.board] as [string, Board])]
/** Bu tahtalardan oynanabilen tüm tek adımlar. */
const steps = starts.flatMap(([name, board]) => colors.flatMap(player => dice.flatMap(roll => {
  const start = playSteps(board, player, roll, [])
  if (!start.ok) return []
  return start.draft.next.map(step => {
    const played = playSteps(board, player, roll, [step])
    if (!played.ok) throw new Error('yasal adım oynanamadı')
    return { name: `${name} ${player} ${step.from}>${step.to}`, before: board, after: played.draft.board }
  })
})))

/** Geçişi 10 ms'lik karelerle oynatır, bittiği anı döndürür. */
function run(before: Board, after: Board, each: (now: number, all: Pose[]) => void): number {
  const { layer: pulls, meshes } = layer()
  pulls.show(placeCheckers(before, 'A'), 0, 'kur')
  pulls.show(placeCheckers(after, 'A'), 0, 'uc')
  for (let now = 0; ; now += 10) {
    pulls.update(now)
    each(now, poses(meshes))
    if (!pulls.moving) return now
    if (now > 2000) throw new Error('hareket bitmedi')
  }
}

describe('pul hareketi', () => {
  test('her yasal adım ve geri alınışı kısa sürer, pullar iç içe geçmez', () => {
    expect(steps.length).toBeGreaterThan(60)
    const wrong: string[] = []
    for (const { name, before, after } of steps) {
      for (const [way, from, to] of [['', before, after], [' geri', after, before]] as const) {
        const hit = colors.some(color => from.bar[color] !== to.bar[color]) && !name.includes('bar')
        let worst = 0
        const duration = run(from, to, (_, all) => {
          for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) worst = Math.max(worst, overlap(a, b))
        })
        if (worst > 0.1) wrong.push(`${name}${way} iç içe ${worst.toFixed(2)}`)
        if (duration < 160 || duration > (hit || name.includes('bar') ? 480 : 290)) wrong.push(`${name}${way} ${duration} ms`)
      }
    }
    expect(wrong).toEqual([])
  })

  test('uçan pul duran zarlara değmez', () => {
    const wrong = new Set<string>()
    const rest = restPoses([3, 5] as [Die, Die], 1)
    for (const { name, before, after } of steps) {
      run(before, after, (_, all) => {
        for (const { at, upright } of all) {
          const near = rest.some(die => Math.hypot(at.x - die.position.x, at.z - die.position.z) < CHECKER.radius + DIE_SIZE * 0.6)
          if (near && !upright && at.y < DIE_SIZE) wrong.add(name)
        }
      })
    }
    expect([...wrong]).toEqual([])
  })

  test('hareketsiz geçiş anında yerleşir, sürüklenen pul bırakılınca yerine döner', () => {
    const { layer: pulls, meshes } = layer()
    pulls.show(placeCheckers(initialBoard, 'A'), 0, 'kur')
    pulls.update(0)
    const home = poses(meshes)
    pulls.drag('A', 8, new Vector3(1, 0.7, 1))
    pulls.update(10)
    expect(poses(meshes).filter(({ at }, i) => !at.equals(home[i]!.at))).toHaveLength(1)
    pulls.release(20, true)
    expect(pulls.moving).toBe(true)
    pulls.update(400)
    expect(pulls.moving).toBe(false)
    expect(poses(meshes)).toEqual(home)

    pulls.show(placeCheckers(steps[0]!.after, 'A'), 500, 'koy')
    expect(pulls.moving).toBe(false)
  })
})
