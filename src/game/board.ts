export type Color = 'A' | 'B'
export type Die = 1 | 2 | 3 | 4 | 5 | 6
export type Dice = readonly [Die, Die]

/** Haneler iki renk için de A'nın açısından 1–24 numaralıdır. A 24'ten 1'e, B 1'den 24'e gider. */
export type Step = { readonly from: number | 'bar'; readonly to: number | 'off'; readonly die: Die }

export type Board = {
  /** `points[0]` 1. hanedir. Artı sayı A'nın, eksi sayı B'nin pul adedidir. */
  readonly points: readonly number[]
  readonly bar: Readonly<Record<Color, number>>
  readonly off: Readonly<Record<Color, number>>
}

export const colors = ['A', 'B'] as const
export const CHECKERS = 15
export const POINTS = 24
/** Göreli uzaklıkta bar. Toplama alanı 0'dır, böylece her adım zar kadar azalmadır. */
export const BAR = POINTS + 1
const HOME = 6

export const initialBoard: Board = {
  points: [-2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, -5, 5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2],
  bar: { A: 0, B: 0 },
  off: { A: 0, B: 0 },
}

export const opponent = (color: Color): Color => (color === 'A' ? 'B' : 'A')

/** Fiziksel hane ile rengin eve uzaklığını birbirine çevirir. İşlem kendi tersidir. */
export const relative = (color: Color, point: number): number => (color === 'A' ? point : BAR - point)

export function countAt(board: Board, color: Color, point: number): number {
  const signed = board.points[point - 1] ?? 0
  return Math.max(0, color === 'A' ? signed : -signed)
}

/** Toplanmamış en gerideki pulun eve uzaklığı. Barda pul varsa 25, hepsi toplandıysa 0. */
export function farthest(board: Board, color: Color): number {
  if (board.bar[color] > 0) return BAR
  for (let distance = POINTS; distance > 0; distance--) {
    if (countAt(board, color, relative(color, distance)) > 0) return distance
  }
  return 0
}

export const canBearOff = (board: Board, color: Color): boolean => farthest(board, color) <= HOME

/** Pulun `color` rengine ait evde, yani onun son altı hanesinde olup olmadığı. */
export const inHome = (color: Color, point: number): boolean => relative(color, point) <= HOME

export function pipCount(board: Board, color: Color): number {
  let pips = board.bar[color] * BAR
  for (let point = 1; point <= POINTS; point++) pips += countAt(board, color, point) * relative(color, point)
  return pips
}

export function checkerCount(board: Board, color: Color): number {
  let total = board.bar[color] + board.off[color]
  for (let point = 1; point <= POINTS; point++) total += countAt(board, color, point)
  return total
}

/** Yasal olduğu bilinen adımı yeni bir tahtaya uygular. Hedefteki tek rakip pul bara çıkar. */
export function applyStep(board: Board, color: Color, { from, to }: Step): Board {
  const sign = color === 'A' ? 1 : -1
  const other = opponent(color)
  const points = [...board.points]
  const bar = { ...board.bar }
  const off = { ...board.off }
  if (from === 'bar') bar[color]--
  else points[from - 1]! -= sign
  if (to === 'off') {
    off[color]++
  } else if (countAt(board, other, to) > 0) {
    points[to - 1] = sign
    bar[other]++
  } else {
    points[to - 1]! += sign
  }
  return { points, bar, off }
}
