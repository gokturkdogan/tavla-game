import type { Board, Color, Dice, Die, Step } from '@/game'

type Side = Partial<Record<number | 'bar', number>>

/** Yazılmayan pullar toplanmış sayılır. */
export function position(A: Side, B: Side): Board {
  const total = (side: Side) => Object.values(side).reduce<number>((sum, count) => sum + (count ?? 0), 0)
  return {
    points: Array.from({ length: 24 }, (_, i) => (A[i + 1] ?? 0) - (B[i + 1] ?? 0)),
    bar: { A: A.bar ?? 0, B: B.bar ?? 0 },
    off: { A: 15 - total(A), B: 15 - total(B) },
  }
}

const swap = <T>({ A, B }: Readonly<Record<Color, T>>): Record<Color, T> => ({ A: B, B: A })
export const otherColor = (color: Color): Color => (color === 'A' ? 'B' : 'A')

/** Aynı konumun iki rengi yer değiştirmiş hali. */
export const mirrorBoard = (board: Board): Board => ({
  points: [...board.points].reverse().map(count => 0 - count),
  bar: swap(board.bar),
  off: swap(board.off),
})
export const mirrorStep = ({ from, to, die }: Step): Step => ({
  from: from === 'bar' ? from : 25 - from,
  to: to === 'off' ? to : 25 - to,
  die,
})

/** `bar/19(6) 19/18(1)` biçiminde tur yazısı. */
export const write = (steps: readonly Step[]) => steps.map(({ from, to, die }) => `${from}/${to}(${die})`).join(' ')
export const read = (text: string): Step[] => text.split(' ').filter(Boolean).map(part => {
  const [, from = '', to = '', die] = /^(\w+)\/(\w+)\((\d)\)$/.exec(part)!
  return { from: from === 'bar' ? from : Number(from), to: to === 'off' ? to : Number(to), die: Number(die) as Die }
})

export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(deepFreeze)
  return value
}

/** Yalnız testte kullanılan tekrarlanabilir zar ve seçim üreteci (mulberry32). */
export function seeded(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const die = () => (1 + Math.floor(next() * 6)) as Die
  return { die, dice: (): Dice => [die(), die()], pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]! }
}
