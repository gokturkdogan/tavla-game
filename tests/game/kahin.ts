import type { Board, Color, Dice } from '@/game'

// Motordan bağımsız, bilerek kaba yazılmış ikinci çözüm. Motorun kodunu kullanmaz.
// Önce her zar sırasındaki tüm devamları üretir, sonra uzunluk ve büyük zar süzgecini uygular.

type Side = { mine: number[]; theirs: number[] }
type Move = { from: number; to: number; die: number }

/** 25 bar, 0 toplama olacak şekilde oynayanın gözünden tahta. */
function view(board: Board, color: Color): Side {
  const mine = new Array<number>(26).fill(0)
  const theirs = new Array<number>(26).fill(0)
  board.points.forEach((count, i) => {
    const point = color === 'A' ? i + 1 : 24 - i
    const own = color === 'A' ? count : -count
    if (own > 0) mine[point] = own
    if (own < 0) theirs[point] = -own
  })
  mine[25] = board.bar[color]
  return { mine, theirs }
}

function moves({ mine, theirs }: Side, die: number): Move[] {
  const found: Move[] = []
  const outside = mine.slice(7).reduce((sum, count) => sum + count, 0)
  for (let from = 25; from >= 1; from--) {
    if (!mine[from] || (mine[25]! > 0 && from !== 25)) continue
    const to = from - die
    if (to > 0) {
      if (theirs[to]! < 2) found.push({ from, to, die })
    } else if (outside === 0 && (to === 0 || mine.slice(from + 1).every(count => count === 0))) {
      found.push({ from, to: 0, die })
    }
  }
  return found
}

function after({ mine, theirs }: Side, { from, to }: Move): Side {
  const next = { mine: [...mine], theirs: [...theirs] }
  next.mine[from]!--
  if (to > 0) {
    next.mine[to]!++
    next.theirs[to] = 0
  }
  return next
}

function sequences(side: Side, dice: number[]): Move[][] {
  const [die, ...rest] = dice
  if (die === undefined) return [[]]
  const options = moves(side, die)
  return options.length === 0 ? [[]] : options.flatMap(move => sequences(after(side, move), rest).map(tail => [move, ...tail]))
}

/** Yasal turların `write` biçimindeki kümesi. */
export function oracleTurns(board: Board, color: Color, [a, b]: Dice): Set<string> {
  const side = view(board, color)
  const all = a === b ? sequences(side, [a, a, a, a]) : [...sequences(side, [a, b]), ...sequences(side, [b, a])]
  const most = Math.max(...all.map(turn => turn.length))
  let legal = all.filter(turn => turn.length === most)
  if (most === 1 && legal.some(([move]) => move!.die === Math.max(a, b))) legal = legal.filter(([move]) => move!.die === Math.max(a, b))
  const point = (distance: number) => (color === 'A' ? distance : 25 - distance)
  return new Set(most === 0 ? [] : legal.map(turn => turn.map(({ from, to, die }) =>
    `${from === 25 ? 'bar' : point(from)}/${to === 0 ? 'off' : point(to)}(${die})`).join(' ')))
}
