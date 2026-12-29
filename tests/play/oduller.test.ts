import { describe, expect, it } from 'vitest'
import { applyAction, initialState, legalTurns, type Board, type Color, type Dice, type GameState } from '@/game'
import type { MatchEvent } from '@/play/match-view'
import { addGains, gainsOf, MIN_EVENTS, noScores, rates, totalPoints, winRates, type Gain } from '@/play/rewards'
import { mirrorBoard, mirrorStep, otherColor, position, read, seeded } from '../game/yardimci'

const LATE = MIN_EVENTS + 1
const brief = (gains: readonly Gain[]) => gains.map(({ kind, player, points, point }) => `${kind} ${player} ${points}${point === null ? '' : ` @${point}`}`)

/** Turu motorla oynar. B için aynı konum aynalanır, kazançlar iki renkte de aynı çıkmalıdır. */
function play(color: Color, board: Board, dice: Dice, text: string): string[] {
  const own = color === 'A' ? board : mirrorBoard(board)
  const steps = color === 'A' ? read(text) : read(text).map(mirrorStep)
  const before: GameState = { phase: 'move', board: own, player: color, dice }
  const event = { type: 'turn', player: color, steps } as const
  const result = applyAction(before, event)
  if (!result.ok) throw new Error('Test turu kurallara uymuyor')
  return brief(gainsOf(before, event, result.state, LATE))
}
const at = (color: Color, point: number) => `@${color === 'A' ? point : 25 - point}`

describe.each(['A', 'B'] as const)('%s oyuncusunun kazancı', color => {
  const rival = otherColor(color)
  const roll = (dice: Dice) => {
    const before: GameState = { phase: 'roll', board: position({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 1: 2, 12: 5, 17: 3, 19: 5 }), player: color }
    const event = { type: 'roll', player: color, dice } as const
    const result = applyAction(before, event)
    if (!result.ok) throw new Error('Zar atılamadı')
    return brief(gainsOf(before, event, result.state, LATE))
  }

  it('çift zar atana yazılır, düz zar kazandırmaz', () => {
    expect(roll([4, 4])).toEqual([`cift ${color} ${rates.cift}`])
    expect(roll([4, 3])).toEqual([])
  })

  it('kurulan her kapı kazandırır, duran kapı yeniden sayılmaz', () => {
    const board = position({ 13: 5, 8: 3, 6: 5, 24: 2 }, { 1: 2, 12: 5, 17: 3, 19: 5 })
    expect(play(color, board, [3, 1], '8/5(3) 6/5(1)')).toEqual([`kapi ${color} ${rates.kapi} ${at(color, 5)}`])
    expect(play(color, board, [5, 2], '13/8(5) 8/6(2)')).toEqual([])
  })

  it('kırılan her pul kazandırır', () => {
    const board = position({ 13: 2, 8: 2 }, { 7: 1, 6: 1, 19: 5 })
    expect(play(color, board, [2, 1], '8/6(2) 8/7(1)')).toEqual([`kirma ${color} ${rates.kirma} ${at(color, 6)}`, `kirma ${color} ${rates.kirma} ${at(color, 7)}`])
  })

  it('kırıp geçilen pul bir kez sayılır', () => {
    const board = position({ 13: 2, 8: 2 }, { 7: 1, 19: 5 })
    expect(play(color, board, [2, 1], '8/7(1) 7/5(2)')).toEqual([`kirma ${color} ${rates.kirma} ${at(color, 7)}`])
  })

  it('toplanan ilk pul ayrı, sonrakiler ucuz yazılır', () => {
    const rivalSide = { 24: 5 }
    const first = position({ 6: 5, 5: 5, 4: 5 }, rivalSide)
    expect(play(color, first, [6, 5], '6/off(6) 5/off(5)')).toEqual([`ilkPul ${color} ${rates.ilkPul}`, `pul ${color} ${rates.pul}`])
    const later = position({ 6: 5, 5: 5, 4: 4 }, rivalSide)
    expect(play(color, later, [6, 5], '6/off(6) 5/off(5)')).toEqual([`pul ${color} ${rates.pul * 2}`])
  })

  it('tahtada biten maç sonuna göre puan ve altın verir', () => {
    const before: GameState = { phase: 'move', board: color === 'A' ? position({ 1: 1 }, { 24: 5, 23: 5 }) : mirrorBoard(position({ 1: 1 }, { 24: 5, 23: 5 })), player: color, dice: [2, 1] }
    const steps = legalTurns(before.board, color, [2, 1])[0]!
    const event = { type: 'turn', player: color, steps } as const
    const result = applyAction(before, event)
    if (!result.ok || result.state.phase !== 'over') throw new Error('Maç bitmedi')
    const win = gainsOf(before, event, result.state, LATE).find(({ kind }) => kind === 'galibiyet')
    expect(win).toMatchObject({ player: color, ...winRates[result.state.result.kind] })
  })

  it.each(['resign', 'timeout'] as const)('%s rakibe galibiyet yazar, çok kısa maçta yazmaz', type => {
    const before: GameState = { phase: 'roll', board: position({ 6: 5 }, { 19: 5 }), player: color }
    const event: MatchEvent = { type, player: color, kind: 'mars' }
    expect(gainsOf(before, event, before, LATE)).toEqual([{ kind: 'galibiyet', player: rival, point: null, count: 1, ...winRates.mars }])
    expect(gainsOf(before, event, before, MIN_EVENTS)).toEqual([])
  })
})

it('katsayıların hepsi farklıdır, altını yalnız galibiyet verir', () => {
  const all = [...Object.values(rates), ...Object.values(winRates).map(({ points }) => points)]
  expect(new Set(all).size).toBe(all.length)
  expect(winRates.normal.gold).toBeLessThan(winRates.mars.gold)
  expect(winRates.mars.gold).toBeLessThan(winRates.katmerli.gold)
})

it('tam bir elde altını yalnız kazanan alır, toplamlar kazançların toplamıdır', () => {
  const random = seeded(8)
  let state: GameState = initialState
  let scores = noScores
  const all: Gain[] = []
  for (let revision = 1; state.phase !== 'over'; revision++) {
    const event: MatchEvent = state.phase === 'opening' ? { type: 'opening', dice: { A: 6, B: 1 } }
      : state.phase === 'roll' ? { type: 'roll', player: state.player, dice: random.dice() }
        : { type: 'turn', player: state.player, steps: random.pick(legalTurns(state.board, state.player, state.dice)) }
    const result = applyAction(state, event)
    if (!result.ok) throw new Error('El oynanamadı')
    const gains = gainsOf(state, event, result.state, revision)
    all.push(...gains)
    scores = addGains(scores, gains)
    state = result.state
  }
  const { winner, kind } = state.result
  expect(scores[winner].gold).toBe(winRates[kind].gold)
  expect(scores[otherColor(winner)].gold).toBe(0)
  expect(scores.A.points + scores.B.points).toBe(all.reduce((sum, { points }) => sum + points, 0))
  expect(all.filter(({ kind: type }) => type === 'ilkPul').length).toBeLessThanOrEqual(2)
  const collected = all.filter(({ player, kind: type }) => player === winner && (type === 'ilkPul' || type === 'pul')).reduce((sum, { count }) => sum + count, 0)
  expect(collected).toBe(15)
})

it('genel puana süren maçın kazancı eklenir, kısa biten maçınki eklenmez', () => {
  const [base, scores] = [{ A: 100, B: 0 }, { A: { points: 5, gold: 0 }, B: { points: 8, gold: 0 } }]
  expect(totalPoints(base, scores, 3, false)).toEqual({ A: 105, B: 8 })
  expect(totalPoints(base, scores, MIN_EVENTS, true)).toEqual(base)
  expect(totalPoints(base, scores, LATE, true)).toEqual({ A: 105, B: 8 })
})
