import { applyAction, colors, initialState, opponent, parseAction, type Action, type Board, type Color, type GameState, type WinKind } from '@/game'

/** Tahta dışı bitiş. `player` kaybeden taraftır, `kind` rakibin kazandığı puanı belirler. */
export type EndEvent = { readonly type: 'resign' | 'timeout'; readonly player: Color; readonly kind: WinKind }
export type MatchEvent = Action | EndEvent

export type Ending = { readonly winner: Color; readonly kind: WinKind; readonly reason: 'board' | EndEvent['type'] }
export type Position = { readonly state: GameState; readonly ending: Ending | null }

export const startPosition: Position = { state: initialState, ending: null }

/**
 * Teslim olan veya süresi dolan tarafın kaybı. Hiç pul toplamadıysa mars, topladıysa normal sayılır, böylece marstan
 * teslim olarak kaçılamaz. Katmerli mars yalnız tahtada biten elde verilir.
 */
export const concededKind = (board: Board, loser: Color): WinKind => (board.off[loser] > 0 ? 'normal' : 'mars')

/** Eylemi veya bitişi uygular. Bitmiş maçta ve kurala uymayan eylemde null döner. */
export function applyEvent({ state, ending }: Position, event: MatchEvent): Position | null {
  if (ending) return null
  if ('kind' in event) {
    return { state, ending: { winner: opponent(event.player), kind: event.kind, reason: event.type } }
  }
  const result = applyAction(state, event)
  if (!result.ok) return null
  const next = result.state
  return { state: next, ending: next.phase === 'over' ? { winner: next.result.winner, kind: next.result.kind, reason: 'board' } : null }
}

const winKinds: readonly WinKind[] = ['normal', 'mars', 'katmerli']

/** Güvenilmeyen kaydı okur, bozuksa null döner. */
export function parseEvent(value: unknown): MatchEvent | null {
  if (typeof value !== 'object' || value === null) return null
  const { type, player, kind } = value as Record<string, unknown>
  if (type !== 'resign' && type !== 'timeout') return parseAction(value)
  const seat = colors.find(color => color === player)
  const winKind = winKinds.find(item => item === kind)
  return seat && winKind ? { type, player: seat, kind: winKind } : null
}
