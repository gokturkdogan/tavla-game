import { describe, expect, it } from 'vitest'
import { applyAction, colors, initialBoard, initialState, opponent, type Board, type Color, type Dice, type GameState } from '@/game'
import { botLevels, chooseTurn, rate, type BotLevel } from '@/play/bot'
import { deepFreeze, mirrorBoard, mirrorStep, position, seeded, write } from '../game/yardimci'

const calm = () => 0
const choose = (board: Board, dice: Dice, level: BotLevel = 'zor') => write(chooseTurn(board, 'A', dice, level, calm))

/** İki bilgisayarı bitene kadar oynatır. Motor her turu denetler, yasa dışı tur hata verir. */
function play(levels: Record<Color, BotLevel>, seed: number): Color {
  const random = seeded(seed)
  const noise = () => random.pick(Array.from({ length: 1000 }, (_, i) => i / 1000))
  let state: GameState = initialState
  while (state.phase !== 'over') {
    const result = state.phase === 'opening' ? applyAction(state, { type: 'opening', dice: { A: random.die(), B: random.die() } })
      : state.phase === 'roll' ? applyAction(state, { type: 'roll', player: state.player, dice: random.dice() })
      : applyAction(state, { type: 'turn', player: state.player, steps: chooseTurn(state.board, state.player, state.dice, levels[state.player], noise) })
    if (!result.ok) throw new Error(result.error.code)
    state = result.state
  }
  return state.result.winner
}

describe('bilgisayarın seçimi', () => {
  it('açılışta 3-1 ile evindeki beşinci haneyi yapar', () => {
    for (const level of botLevels) expect(choose(initialBoard, [3, 1], level).split(' ').sort()).toEqual(['6/5(1)', '8/5(3)'])
  })

  it('bitirebildiği elde bitirir', () => {
    const turn = chooseTurn(position({ 2: 1, 1: 1 }, { 19: 8, 18: 7 }), 'A', [6, 5], 'zor', calm)
    expect(turn.map(step => step.to)).toEqual(['off', 'off'])
  })

  it('oynanacak hamle yoksa boş döner', () => {
    const shut = position({ bar: 1, 6: 5, 8: 4, 13: 5 }, { 19: 2, 20: 2, 21: 2, 22: 2, 23: 2, 24: 2, 12: 3 })
    for (const level of botLevels) expect(chooseTurn(shut, 'A', [6, 5], level, calm)).toEqual([])
  })

  it('iki renkte aynı kararı verir, tahtayı değiştirmez', () => {
    const board = deepFreeze(position({ 24: 1, 13: 5, 8: 3, 6: 5, 5: 1 }, { 1: 2, 12: 5, 17: 3, 19: 5 }))
    for (const level of botLevels) {
      for (const dice of [[6, 4], [5, 2], [3, 3]] as const) {
        const white = applied(board, 'A', dice, level)
        expect(mirrorBoard(applied(mirrorBoard(board), 'B', dice, level))).toEqual(white)
      }
    }
  })

  it('açık pulu kapalıdan, kırık rakibi kırılmamıştan iyi sayar', () => {
    const rest = { 1: 2, 12: 5, 17: 3, 19: 4 }
    const safe = position({ 13: 5, 8: 4, 6: 6 }, { ...rest, 2: 1 })
    expect(rate(safe, 'A')).toBeGreaterThan(rate(position({ 13: 5, 8: 4, 6: 5, 7: 1 }, { ...rest, 2: 1 }), 'A'))
    expect(rate(position({ 13: 5, 8: 4, 6: 6 }, { ...rest, bar: 1 }), 'A')).toBeGreaterThan(rate(safe, 'A'))
  })
})

const applied = (board: Board, color: Color, dice: Dice, level: BotLevel): Board => {
  const steps = chooseTurn(board, color, dice, level, calm)
  const result = applyAction({ phase: 'move', board, player: color, dice }, { type: 'turn', player: color, steps })
  if (!result.ok) throw new Error(`${result.error.code} ${write(steps.map(mirrorStep))}`)
  return result.state.board
}

describe('zorluk', () => {
  /** Tohumlar sabittir, sonuç her koşuda aynıdır. Koltuk her elde değişir. */
  const wins = (strong: BotLevel, weak: BotLevel, games: number) => Array.from({ length: games }, (_, i) => {
    const seat = colors[i % 2]!
    return play({ [seat]: strong, [opponent(seat)]: weak } as Record<Color, BotLevel>, i + 1) === seat
  }).filter(Boolean).length

  it('orta kolayı açık farkla yener, bütün eller kurala uyar', () => expect(wins('orta', 'kolay', 40)).toBeGreaterThanOrEqual(26))
  it('zor kolayı açık farkla yener', () => expect(wins('zor', 'kolay', 8)).toBeGreaterThanOrEqual(5), 30_000)
})
