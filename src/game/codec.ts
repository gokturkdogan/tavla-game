import { CHECKERS, checkerCount, colors, initialBoard, POINTS, type Board, type Color, type Dice, type Die, type Step } from './board'
import { resultOf, type Action, type GameState } from './game'
import { nextSteps, usesOf } from './moves'

/** Kayıt biçimi veya kurallar uyumsuz değişirse artar. */
export const RULES_VERSION = 1

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isInteger = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max
const isColor = (value: unknown): value is Color => colors.some(color => color === value)
export const isDie = (value: unknown): value is Die => isInteger(value, 1, 6)
const isDice = (value: unknown): value is Dice => Array.isArray(value) && value.length === 2 && value.every(isDie)

function parseCounts(value: unknown): Record<Color, number> | null {
  if (!isFields(value)) return null
  const { A, B } = value
  return isInteger(A, 0, CHECKERS) && isInteger(B, 0, CHECKERS) ? { A, B } : null
}

function parseBoard(value: unknown): Board | null {
  if (!isFields(value) || !Array.isArray(value.points) || value.points.length !== POINTS) return null
  const points: unknown[] = value.points
  const bar = parseCounts(value.bar)
  const off = parseCounts(value.off)
  if (!bar || !off || !points.every(count => isInteger(count, -CHECKERS, CHECKERS))) return null
  const board = { points: [...points], bar, off }
  return colors.every(color => checkerCount(board, color) === CHECKERS) ? board : null
}

const sameBoard = (a: Board, b: Board) => JSON.stringify(a) === JSON.stringify(b)

/** Düz JSON nesnesi. JSONB sütununa veya ağa olduğu gibi yazılabilir. */
export const encodeState = (state: GameState) => ({ v: RULES_VERSION, ...state })

/** Güvenilmeyen kaydı okur. Biçimi veya kuralı bozuk durum için null döner, fazladan alanları atar. */
export function parseState(value: unknown): GameState | null {
  if (!isFields(value) || value.v !== RULES_VERSION) return null
  const board = parseBoard(value.board)
  if (!board) return null
  const { phase, player, dice } = value
  const result = resultOf(board)
  // Sonuç tahtadan yeniden hesaplanır, kayıttaki puana güvenilmez.
  if (phase === 'over') return result && { phase, board, result }
  if (result) return null
  if (phase === 'opening') return sameBoard(board, initialBoard) ? { phase, board } : null
  if (!isColor(player)) return null
  if (phase === 'roll') return { phase, board, player }
  // Hamlesiz zar kendiliğinden pas geçtiği için bu aşamada hep oynanacak bir adım vardır.
  if (phase !== 'move' || !isDice(dice) || nextSteps(board, player, usesOf(dice)).length === 0) return null
  return { phase, board, player, dice: [dice[0], dice[1]] }
}

function parseStep(value: unknown): Step | null {
  if (!isFields(value)) return null
  const { from, to, die } = value
  if (!isDie(die) || !(from === 'bar' || isInteger(from, 1, POINTS)) || !(to === 'off' || isInteger(to, 1, POINTS))) return null
  return { from, to, die }
}

/** Bir turda en çok dört adım olur. Yasal olup olmadığına bakmaz. */
export function parseSteps(value: unknown): Step[] | null {
  if (!Array.isArray(value) || value.length > 4) return null
  const steps = value.map(parseStep)
  return steps.every(step => step !== null) ? steps : null
}

/** Yalnız biçimi denetler. Eylemin o anda yasal olup olmadığına `applyAction` karar verir. */
export function parseAction(value: unknown): Action | null {
  if (!isFields(value)) return null
  const { type, player, dice } = value
  if (type === 'opening') {
    if (!isFields(dice) || !isDie(dice.A) || !isDie(dice.B)) return null
    return { type, dice: { A: dice.A, B: dice.B } }
  }
  if (!isColor(player)) return null
  if (type === 'roll') return isDice(dice) ? { type, player, dice: [dice[0], dice[1]] } : null
  const steps = type === 'turn' && parseSteps(value.steps)
  return steps ? { type: 'turn', player, steps } : null
}
