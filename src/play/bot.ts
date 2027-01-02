import { countAt, distinctTurns, farthest, opponent, pipCount, relative, type Board, type Color, type Dice, type Outcome, type Step } from '@/game'

/** Antrenmandaki bilgisayarın güçleri, kolaydan zora. */
export const botLevels = ['kolay', 'orta', 'zor'] as const
export type BotLevel = (typeof botLevels)[number]

/** Kararı bozan rastgele pay, adım cinsinden. Büyüdükçe bilgisayar açık verir ve fırsat kaçırır. */
const noise: Record<BotLevel, number> = { kolay: 70, orta: 25, zor: 0 }
/** Zor düzeyde rakibin yanıtına bakılan aday tur sayısı. Kalanı ilk bakışta elenir. */
const CANDIDATES = 4

const BAR = 25
const HOME = 6
const faces = [1, 2, 3, 4, 5, 6] as const
/** Yirmi bir farklı atış. Çift olmayan iki kat sık gelir. */
const rolls = faces.flatMap(first => faces.filter(second => second >= first).map(second => ({ dice: [first, second] as Dice, weight: first === second ? 1 : 2 })))

/** Yapılmış hanenin değeri, eve uzaklığına göre. Kendi evi ve hemen önü rakibi tutar, rakip evindeki hane sığınaktır. */
const pointValue = (distance: number): number => (
  distance <= HOME ? [0, 1, 2, 4, 6, 7, 6][distance]! : distance <= 8 ? 5 : distance <= 11 ? 2 : distance >= 20 && distance <= 22 ? 5 : distance > 18 ? 3 : 1
)

/** Rakibin sıradaki atışta `target` uzaklığındaki açık pulu 36 atıştan kaçında vurabildiği. Dizide `i`, `color` için `i` uzaklığındaki hanedir. */
function shots(rivals: readonly number[], own: readonly number[], target: number): number {
  const open = (distance: number) => own[distance]! < 2
  const reaches = (from: number, [first, second]: Dice) => {
    const gap = target - from
    if (gap === first || gap === second) return true
    if (first !== second) return gap === first + second && (open(from + first) || open(from + second))
    const uses = gap / first
    return Number.isInteger(uses) && uses <= 4 && Array.from({ length: uses - 1 }, (_, i) => from + first * (i + 1)).every(open)
  }
  // Barda pulu olan rakip önce girer, öbür pullarıyla vurması zorlaşır.
  const hunters = rivals.flatMap((count, from) => (count > 0 && from < target && (rivals[0] === 0 || from === 0) ? [from] : []))
  return rolls.reduce((sum, { dice, weight }) => sum + (hunters.some(from => reaches(from, dice)) ? weight : 0), 0)
}

/** `color` turunu bitirmiş, sıra rakibe geçmişken tahtanın `color` için değeri. Birimi kabaca adımdır, büyük olan iyidir. */
export function rate(board: Board, color: Color): number {
  const rival = opponent(color)
  if (board.off[color] === 15) return 1000 + (board.off[rival] === 0 ? 500 : 0)
  const own = Array.from({ length: BAR + 1 }, (_, i) => (i === BAR ? board.bar[color] : i === 0 ? 0 : countAt(board, color, relative(color, i))))
  const rivals = Array.from({ length: BAR }, (_, i) => (i === 0 ? board.bar[rival] : countAt(board, rival, relative(color, i))))
  let value = pipCount(board, rival) - pipCount(board, color) + 4 * (board.off[color] - board.off[rival])
  // Pullar birbirini geçtiyse yalnız yarış kalır. Eve dengeli dağılmak zarı boşa harcamaz.
  if (farthest(board, color) + farthest(board, rival) <= BAR) {
    return value - own.slice(1, HOME + 1).reduce((sum, count) => sum + Math.max(0, count - 3), 0)
  }

  const closed = own.slice(1, HOME + 1).filter(count => count > 1).length
  const rivalClosed = rivals.slice(BAR - HOME).filter(count => count > 1).length
  let run = 0
  let wall = 0
  for (let distance = 1; distance < BAR; distance++) {
    const count = own[distance]!
    if (count > 1) value += pointValue(distance)
    if (count > 3) value -= 2 * (count - 3)
    if (count === 1) value -= shots(rivals, own, distance) / 36 * (BAR - distance + 4 + 3 * rivalClosed)
    run = count > 1 ? run + 1 : 0
    // Duvar yalnız arkasında kalan rakip pulu varsa işe yarar.
    if (rivals.slice(0, distance - run + 1).some(behind => behind > 0)) wall = Math.max(wall, run)
  }
  value += [0, 0, 0, 3, 8, 16, 26][Math.min(wall, 6)]!
  value += board.bar[rival] * (2 + 3 * closed) - board.bar[color] * (2 + 3 * rivalClosed)
  return value
}

/** Rakip her atışta kendine en iyi yanıtı verirse kalan ortalama değer. */
function foresee(board: Board, color: Color): number {
  const rival = opponent(color)
  if (board.off[color] === 15) return rate(board, color)
  return rolls.reduce((sum, { dice, weight }) => {
    const replies = distinctTurns(board, rival, dice)
    const best = replies.length > 0 ? Math.max(...replies.map(reply => rate(reply.board, rival))) : rate(board, rival)
    return sum - best * weight
  }, 0) / 36
}

const best = (turns: readonly Outcome[], value: (turn: Outcome) => number): Outcome | undefined => (
  turns.map(turn => ({ turn, value: value(turn) })).sort((a, b) => b.value - a.value)[0]?.turn
)

/** Bilgisayarın oynayacağı tam yasal tur. Oynanacak hamle yoksa boştur. `random` 0 ile 1 arasında sayı verir, zar üretmez. */
export function chooseTurn(board: Board, color: Color, dice: Dice, level: BotLevel, random: () => number): readonly Step[] {
  const turns = distinctTurns(board, color, dice)
  if (level !== 'zor') return best(turns, turn => rate(turn.board, color) + noise[level] * random())?.steps ?? []
  const finalists = turns.map(turn => ({ turn, value: rate(turn.board, color) })).sort((a, b) => b.value - a.value).slice(0, CANDIDATES)
  return best(finalists.map(({ turn }) => turn), turn => foresee(turn.board, color))?.steps ?? []
}
