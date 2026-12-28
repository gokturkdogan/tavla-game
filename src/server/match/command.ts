import { applyAction, parseSteps, type Color, type Die, type Step } from '@/game'
import type { ErrorKey } from '@/i18n/messages/hata'
import type { EndEvent, MatchEvent } from '@/play/match-view'
import { concededKind } from './events'
import type { StoredMatch } from './store'

/** İstemcinin iletebildiği tek şey niyettir. Zar, süre, sonuç ve puan bu türde yer almaz. */
export type Command = { readonly commandId: string; readonly expectedRevision: number } & (
  | { readonly type: 'roll' | 'resign' | 'checkTimeout' }
  | { readonly type: 'submitTurn'; readonly steps: readonly Step[] }
)

export const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Tam olarak beklenen alanları taşıyan komutu okur. Fazladan her alan (tahta, zar, puan, saat) komutu geçersiz kılar. */
export function parseCommand(body: Readonly<Record<string, unknown>>): Command | null {
  const { type, commandId, expectedRevision, steps, ...extra } = body
  if (Object.keys(extra).length > 0 || typeof commandId !== 'string' || !UUID.test(commandId)) return null
  if (typeof expectedRevision !== 'number' || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) return null
  const base = { commandId: commandId.toLowerCase(), expectedRevision }
  if (type === 'submitTurn') {
    const parsed = parseSteps(steps)
    // Bir adım yalnız from, to ve die taşır.
    const exact = parsed && (steps as object[]).every(step => Object.keys(step).length === 3)
    return exact ? { type, steps: parsed, ...base } : null
  }
  if (type !== 'roll' && type !== 'resign' && type !== 'checkTimeout') return null
  return 'steps' in body ? null : { type, ...base }
}

/** `events` yazılacak olaylardır. Ret nedeni varken de dolu olabilir: geç gelen hamle süre aşımını kaydettirir. */
export type Decision = { readonly events: readonly MatchEvent[]; readonly refusal: ErrorKey | null }

const accept = (...events: MatchEvent[]): Decision => ({ events, refusal: null })
const refuse = (refusal: ErrorKey): Decision => ({ events: [], refusal })

/** Son tarihte veya sonrasında sıradaki oyuncunun kaybı. Süre dolmadıysa null. */
export function overdue({ state, ending, deadlineAt }: StoredMatch, now: Date): EndEvent | null {
  if (ending || !deadlineAt || now < deadlineAt || !('player' in state)) return null
  return { type: 'timeout', player: state.player, kind: concededKind(state.board, state.player) }
}

/** Kilitli maç için tek karar yeri. `now` kilit alındıktan sonraki veritabanı saatidir. Zar yalnız geçerli istekte atılır. */
export function decide(match: StoredMatch, seat: Color, command: Command, now: Date, roll: () => Die): Decision {
  const { state } = match
  if (command.expectedRevision !== match.revision) return refuse('macDegisti')
  if (match.ending) return refuse('macBitti')
  const late = overdue(match, now)
  if (late) return { events: [late], refusal: command.type === 'checkTimeout' ? null : 'sureDoldu' }
  if (command.type === 'checkTimeout') return accept()
  if (command.type === 'resign') return accept({ type: 'resign', player: seat, kind: concededKind(state.board, seat) })

  if (command.type === 'submitTurn') {
    if (state.phase !== 'move' || state.player !== seat) return refuse('hamleSirasi')
    const turn = { type: 'turn', player: seat, steps: command.steps } as const
    return applyAction(state, turn).ok ? accept(turn) : refuse('hamleGecersiz')
  }
  if (state.phase !== 'roll' || state.player !== seat) return refuse('hamleSirasi')
  return accept({ type: 'roll', player: seat, dice: [roll(), roll()] })
}

/** Eşitlikte ikisi de yeniden atar, her atış ayrı olaydır. Sonuncusunda büyük atan başlar. */
export function openingRolls(roll: () => Die): MatchEvent[] {
  const events: MatchEvent[] = []
  for (;;) {
    const dice = { A: roll(), B: roll() }
    events.push({ type: 'opening', dice })
    if (dice.A !== dice.B) return events
  }
}
