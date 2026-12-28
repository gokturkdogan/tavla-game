import {
  CHECKERS, colors, countAt, inHome, initialBoard, opponent, POINTS,
  type Board, type Color, type Dice, type Die, type Step,
} from './board'
import { nextSteps, playSteps, usesOf } from './moves'

export type WinKind = 'normal' | 'mars' | 'katmerli'
export type Result = { readonly winner: Color; readonly kind: WinKind; readonly points: 1 | 2 | 3 }

export type GameState =
  | { readonly phase: 'opening'; readonly board: Board }
  | { readonly phase: 'roll'; readonly board: Board; readonly player: Color }
  | { readonly phase: 'move'; readonly board: Board; readonly player: Color; readonly dice: Dice }
  | { readonly phase: 'over'; readonly board: Board; readonly result: Result }

/** Kaydedilen eylemler. Zar dışarıdan gelir. Pas eylem değildir, zardan türer. */
export type Action =
  | { readonly type: 'opening'; readonly dice: Readonly<Record<Color, Die>> }
  | { readonly type: 'roll'; readonly player: Color; readonly dice: Dice }
  | { readonly type: 'turn'; readonly player: Color; readonly steps: readonly Step[] }

export type GameError =
  | { readonly code: 'wrongPhase' | 'wrongPlayer' | 'incompleteTurn' }
  /** `index` tam yasal hiçbir tura uymayan ilk adımdır. */
  | { readonly code: 'illegalStep'; readonly index: number }

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly passed: boolean }
  | { readonly ok: false; readonly error: GameError }

export const initialState: GameState = { phase: 'opening', board: initialBoard }

const points = { normal: 1, mars: 2, katmerli: 3 } as const

/** Bir renk 15 pulunu topladıysa sonuç, aksi halde null. */
export function resultOf(board: Board): Result | null {
  const winner = colors.find(color => board.off[color] === CHECKERS)
  if (!winner) return null
  const loser = opponent(winner)
  const trapped = board.bar[loser] > 0 ||
    Array.from({ length: POINTS }, (_, i) => i + 1).some(point => inHome(winner, point) && countAt(board, loser, point) > 0)
  const kind = board.off[loser] > 0 ? 'normal' : trapped ? 'katmerli' : 'mars'
  return { winner, kind, points: points[kind] }
}

const fail = (error: GameError): ActionResult => ({ ok: false, error })
const done = (state: GameState, passed = false): ActionResult => ({ ok: true, state, passed })

/** Tek geçiş işlevi. Durumu değiştirmez, reddedilen eylemde yalnız hata döner. */
export function applyAction(state: GameState, action: Action): ActionResult {
  const { board } = state
  if (action.type === 'opening') {
    if (state.phase !== 'opening') return fail({ code: 'wrongPhase' })
    const { A, B } = action.dice
    return done(A === B ? state : { phase: 'move', board, player: A > B ? 'A' : 'B', dice: [A, B] })
  }
  if (action.type === 'roll') {
    if (state.phase !== 'roll') return fail({ code: 'wrongPhase' })
    const { player } = state
    if (action.player !== player) return fail({ code: 'wrongPlayer' })
    return nextSteps(board, player, usesOf(action.dice)).length > 0
      ? done({ phase: 'move', board, player, dice: action.dice })
      : done({ phase: 'roll', board, player: opponent(player) }, true)
  }
  if (state.phase !== 'move') return fail({ code: 'wrongPhase' })
  const { player, dice } = state
  if (action.player !== player) return fail({ code: 'wrongPlayer' })
  const played = playSteps(board, player, dice, action.steps)
  if (!played.ok) return fail(played.error)
  if (played.draft.next.length > 0) return fail({ code: 'incompleteTurn' })
  const result = resultOf(played.draft.board)
  return done(result
    ? { phase: 'over', board: played.draft.board, result }
    : { phase: 'roll', board: played.draft.board, player: opponent(player) })
}

export type ReplayResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly error: GameError; readonly index: number }

/** Eylem kaydından durumu baştan kurar. `index` uygulanamayan ilk eylemdir. */
export function replay(actions: readonly Action[]): ReplayResult {
  let state = initialState
  for (const [index, action] of actions.entries()) {
    const applied = applyAction(state, action)
    if (!applied.ok) return { ok: false, error: applied.error, index }
    state = applied.state
  }
  return { ok: true, state }
}
