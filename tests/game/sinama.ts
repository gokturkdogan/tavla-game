import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  applyAction, colors, encodeState, initialState, legalTurns, opponent, parseAction, parseState, pipCount, playSteps, relative, replay,
  type Action, type Board, type Color, type GameState, type Step,
} from '@/game'
import { oracleTurns } from './kahin'
import { deepFreeze, mirrorBoard, mirrorStep, seeded, write } from './yardimci'

type Transition = { before: GameState; action: Action; after: GameState; passed: boolean; actions: readonly Action[] }
/** Bozulduysa ayrıntısını, sağlamsa null döndürür. */
export type Invariant = (transition: Transition) => unknown

const differ = (actual: unknown, expected: unknown) => (isDeepStrictEqual(actual, expected) ? null : { actual, expected })
const isSetEqual = (a: Set<string>, b: Set<string>) => a.size === b.size && a.isSubsetOf(b)
const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

/** Turun iki rengin pip sayısını tam ne kadar değiştirmesi gerektiği, tahtaya bakmadan adımlardan. */
function expectedPips(board: Board, color: Color, steps: readonly Step[]) {
  const pips = { A: pipCount(board, 'A'), B: pipCount(board, 'B') }
  const points = [...board.points]
  const sign = color === 'A' ? 1 : -1
  for (const { from, to, die } of steps) {
    const start = from === 'bar' ? 25 : relative(color, from)
    const end = to === 'off' ? 0 : relative(color, to)
    if (end >= start || (to === 'off' ? die < start : start - end !== die)) return null
    pips[color] -= start - end
    if (from !== 'bar') points[from - 1]! -= sign
    if (to === 'off') continue
    if (points[to - 1] === -sign) {
      pips[opponent(color)] += 25 - relative(opponent(color), to)
      points[to - 1] = 0
    }
    points[to - 1]! += sign
  }
  return pips
}

export const invariants: Record<string, Invariant> = {
  '15 pul': ({ after: { board } }) => colors.map(color => {
    const sign = color === 'A' ? 1 : -1
    const onBoard = board.points.reduce((sum, count) => sum + Math.max(0, count * sign), 0)
    return Math.min(board.bar[color], board.off[color]) < 0 || onBoard + board.bar[color] + board.off[color] !== 15 ? color : null
  }).find(Boolean) ?? null,

  'yön ve pip': ({ before, action, after }) => action.type === 'turn'
    ? differ({ A: pipCount(after.board, 'A'), B: pipCount(after.board, 'B') }, expectedPips(before.board, action.player, action.steps))
    : differ(after.board, before.board),

  'sıra ve pas': ({ before, action, after, passed }) => {
    if (action.type === 'opening') return differ(passed, false)
    if (after.phase === 'over') return differ([after.result.winner, after.board.off[action.player]], [action.player, 15])
    const blocked = action.type === 'roll' && oracleTurns(before.board, action.player, action.dice).size === 0
    const keeps = action.type === 'roll' && !blocked
    return differ([passed, after.phase, 'player' in after && after.player],
      [blocked, keeps ? 'move' : 'roll', keeps ? action.player : opponent(action.player)])
  },

  'geçerli hamleler': ({ after }) => {
    if (after.phase !== 'move') return null
    const actual = new Set(legalTurns(after.board, after.player, after.dice).map(write))
    const expected = oracleTurns(after.board, after.player, after.dice)
    return isSetEqual(actual, expected) ? null : {
      fazla: [...actual.difference(expected)].slice(0, 5), eksik: [...expected.difference(actual)].slice(0, 5),
    }
  },

  'iki renk simetrisi': ({ after }) => {
    if (after.phase !== 'move') return null
    const mirrored = legalTurns(mirrorBoard(after.board), opponent(after.player), after.dice)
    return isSetEqual(new Set(mirrored.map(turn => write(turn.map(mirrorStep)))),
      new Set(legalTurns(after.board, after.player, after.dice).map(write))) ? null : 'ayna farklı'
  },

  'yarım tur': ({ before, action }) => {
    if (action.type !== 'turn' || before.phase !== 'move') return null
    for (let count = 0; count < action.steps.length; count++) {
      const steps = action.steps.slice(0, count)
      const draft = playSteps(before.board, action.player, before.dice, steps)
      if (!draft.ok || !draft.draft.next.some(step => isDeepStrictEqual(step, action.steps[count]))) return { count, draft }
      const early = applyAction(before, { ...action, steps })
      if (early.ok || early.error.code !== 'incompleteTurn') return { count, early }
    }
    const extra = applyAction(before, { ...action, steps: [...action.steps, action.steps[0]!] })
    return extra.ok ? { extra } : differ(extra.error, { code: 'illegalStep', index: action.steps.length })
  },

  'kayıt': ({ action, after }) =>
    differ([parseState(json(encodeState(after))), parseAction(json(action))], [after, action]),

  // Her adımda baştan oynatmak karesel büyür, onda bir ve el sonu yeterlidir.
  'tekrar oynatma': ({ actions, after }) =>
    actions.length % 10 === 0 || after.phase === 'over' ? differ(replay(actions), { ok: true, state: after }) : null,
}

export type Coverage = Record<'durum' | 'pas' | 'kırma' | 'giriş' | 'toplama' | 'kısmi tur' | 'el', number>

/** Tohumdan bir el oynatır. İlk bozulan değişmezde dökümü `dumpDir` altına yazar ve kısa hata fırlatır. */
export function playSeed(seed: number, dumpDir: string, checks: Record<string, Invariant> = invariants): Coverage {
  const random = seeded(seed)
  const actions: Action[] = []
  const coverage: Coverage = { durum: 0, pas: 0, 'kırma': 0, 'giriş': 0, toplama: 0, 'kısmi tur': 0, el: 0 }
  let state: GameState = initialState

  const nextAction = (): Action => {
    if (state.phase === 'opening') return { type: 'opening', dice: { A: random.die(), B: random.die() } }
    if (state.phase === 'roll') return { type: 'roll', player: state.player, dice: random.dice() }
    if (state.phase === 'move') {
      return { type: 'turn', player: state.player, steps: random.pick(legalTurns(state.board, state.player, state.dice)) }
    }
    throw new Error('El bitti.')
  }

  while (state.phase !== 'over') {
    const before: GameState = deepFreeze(state)
    let broken = 'geçiş'
    let detail: unknown = null
    let action: Action | null = null
    try {
      action = deepFreeze(nextAction())
      actions.push(action)
      const applied = applyAction(before, action)
      if (applied.ok) {
        state = deepFreeze(applied.state)
        for (const [name, check] of Object.entries(checks)) {
          broken = name
          detail = check({ before, action, after: state, passed: applied.passed, actions })
          if (detail !== null) break
        }
        coverage.pas += Number(applied.passed)
      } else {
        detail = applied.error
      }
    } catch (error) {
      detail = error instanceof Error ? { hata: error.message } : { hata: String(error) }
    }
    if (detail !== null || !action) {
      mkdirSync(dumpDir, { recursive: true })
      writeFileSync(join(dumpDir, `tohum-${seed}.json`),
        JSON.stringify({ tohum: seed, adim: actions.length, bozulan: broken, ayrinti: detail, once: before, sonra: state, eylemler: actions }, null, 1))
      const failure = new Error(`tohum ${seed} · adım ${actions.length} · ${broken}`)
      failure.stack = failure.message
      throw failure
    }

    coverage.durum++
    if (action.type === 'turn' && before.phase === 'move') {
      const rival = opponent(action.player)
      coverage['kırma'] += Number(state.board.bar[rival] > before.board.bar[rival])
      coverage['giriş'] += Number(action.steps.some(step => step.from === 'bar'))
      coverage.toplama += Number(action.steps.some(step => step.to === 'off'))
      coverage['kısmi tur'] += Number(action.steps.length < (before.dice[0] === before.dice[1] ? 4 : 2))
    }
  }
  coverage.el++
  return coverage
}
