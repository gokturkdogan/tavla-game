import { randomUUID } from 'node:crypto'
import { describe, expect, test, vi } from 'vitest'
import { initialBoard, type Die, type GameState } from '@/game'
import { decide, openingRolls, parseCommand, type Command } from '@/server/match/command'
import { rollDie } from '@/server/match/dice'
import type { StoredMatch } from '@/server/match/store'
import { position } from '../game/yardimci'

const commandId = randomUUID()
const deadlineAt = new Date('2030-01-01T00:01:30.000Z')
const before = new Date(deadlineAt.getTime() - 1)
const matchOf = (state: GameState, change: Partial<StoredMatch> = {}): StoredMatch => ({ id: 'm', state, ending: null, revision: 7, deadlineAt, ...change })
const rolling = matchOf({ phase: 'roll', board: initialBoard, player: 'A' })
const moving = matchOf({ phase: 'move', board: initialBoard, player: 'A', dice: [3, 1] })
const send = (type: 'roll' | 'resign' | 'checkTimeout', expectedRevision = 7): Command => ({ type, commandId, expectedRevision })
const turn = (...steps: [number, number, Die][]): Command => ({ type: 'submitTurn', commandId, expectedRevision: 7, steps: steps.map(([from, to, die]) => ({ from, to, die })) })
const noRoll = () => { throw new Error('Zar atılmamalıydı') }
const fixed = (...dice: Die[]) => () => dice.shift()!

describe('komut biçimi', () => {
  const step = { from: 8, to: 5, die: 3 }
  test('yalnız tanımlı alanlar okunur', () => {
    expect(parseCommand({ type: 'roll', commandId: commandId.toUpperCase(), expectedRevision: 0 })).toEqual({ type: 'roll', commandId, expectedRevision: 0 })
    expect(parseCommand({ type: 'submitTurn', commandId, expectedRevision: 3, steps: [step] })).toEqual({ type: 'submitTurn', commandId, expectedRevision: 3, steps: [step] })
  })

  test('sunucunun belirlediği her alan ve bozuk değer komutu geçersiz kılar', () => {
    const base = { type: 'roll', commandId, expectedRevision: 3 }
    for (const extra of [{ dice: [6, 6] }, { board: initialBoard }, { state: {} }, { points: 3 }, { winner: 'A' }, { now: 1 }, { player: 'B' }, { steps: [] }]) {
      expect(parseCommand({ ...base, ...extra }), JSON.stringify(extra)).toBeNull()
    }
    for (const change of [{ type: 'opening' }, { type: 'timeout' }, { type: undefined }, { commandId: 'x' }, { commandId: 5 }, { expectedRevision: '3' }, { expectedRevision: -1 }, { expectedRevision: 1.5 }, { expectedRevision: undefined }]) {
      expect(parseCommand({ ...base, ...change }), JSON.stringify(change)).toBeNull()
    }
    for (const steps of [undefined, {}, [null], [{ ...step, board: initialBoard }], [{ ...step, die: 7 }], [{ from: 25, to: 24, die: 1 }], Array(5).fill(step)]) {
      expect(parseCommand({ ...base, type: 'submitTurn', steps }), JSON.stringify(steps)).toBeNull()
    }
  })
})

describe('karar', () => {
  test('son milisaniyeden önce hamle geçerli, son tarihin kendisinde kayıptır', () => {
    expect(decide(rolling, 'A', send('roll'), before, fixed(6, 5))).toEqual({ events: [{ type: 'roll', player: 'A', dice: [6, 5] }], refusal: null })
    expect(decide(moving, 'A', turn([8, 5, 3], [6, 5, 1]), before, noRoll).refusal).toBeNull()
    const lost = { type: 'timeout', player: 'A', kind: 'mars' }
    for (const command of [send('roll'), send('resign')]) expect(decide(rolling, 'A', command, deadlineAt, noRoll)).toEqual({ events: [lost], refusal: 'sureDoldu' })
    expect(decide(moving, 'A', turn([8, 5, 3], [6, 5, 1]), deadlineAt, noRoll)).toEqual({ events: [lost], refusal: 'sureDoldu' })
    // Rakibin geç teslimi de sıradakinin süre kaybını değiştirmez.
    expect(decide(rolling, 'B', send('resign'), deadlineAt, noRoll).events).toEqual([lost])
    expect(decide(rolling, 'B', send('checkTimeout'), deadlineAt, noRoll)).toEqual({ events: [lost], refusal: null })
    expect(decide(rolling, 'B', send('checkTimeout'), before, noRoll)).toEqual({ events: [], refusal: null })
  })

  test('eski sürüm süreden, biten maç her şeyden önce reddedilir', () => {
    for (const revision of [6, 8]) expect(decide(rolling, 'A', send('roll', revision), deadlineAt, noRoll)).toEqual({ events: [], refusal: 'macDegisti' })
    const over = matchOf(rolling.state, { ending: { winner: 'B', kind: 'mars', reason: 'resign' }, deadlineAt: null })
    for (const type of ['roll', 'resign', 'checkTimeout'] as const) expect(decide(over, 'A', send(type), deadlineAt, noRoll)).toEqual({ events: [], refusal: 'macBitti' })
  })

  test('sıra ve aşama dışı istek zar attırmaz', () => {
    for (const [match, seat, command] of [[rolling, 'B', send('roll')], [moving, 'A', send('roll')], [rolling, 'A', turn([8, 5, 3])], [moving, 'B', turn([8, 5, 3])]] as const) {
      expect(decide(match, seat, command, before, noRoll)).toEqual({ events: [], refusal: 'hamleSirasi' })
    }
  })

  test('eksik, fazla ve yasak adımlı tur bütün olarak reddedilir', () => {
    for (const command of [turn(), turn([8, 5, 3]), turn([8, 5, 3], [6, 5, 1], [6, 5, 1]), turn([8, 4, 3], [6, 5, 1]), turn([24, 21, 3], [13, 12, 1], [8, 7, 1])]) {
      expect(decide(moving, 'A', command, before, noRoll)).toEqual({ events: [], refusal: 'hamleGecersiz' })
    }
  })

  test('teslimde pul toplamamış taraf mars, toplamış taraf normal kaybeder', () => {
    const board = position({ 1: 5 }, { 24: 15 })
    const late = matchOf({ phase: 'roll', board, player: 'B' })
    expect(decide(late, 'A', send('resign'), before, noRoll).events).toEqual([{ type: 'resign', player: 'A', kind: 'normal' }])
    expect(decide(late, 'B', send('resign'), before, noRoll).events).toEqual([{ type: 'resign', player: 'B', kind: 'mars' }])
  })
})

test('açılışta eşitlik yeniden atılır, her atış kaydedilir', () => {
  expect(openingRolls(fixed(2, 2, 5, 5, 1, 4))).toEqual([{ A: 2, B: 2 }, { A: 5, B: 5 }, { A: 1, B: 4 }].map(dice => ({ type: 'opening', dice })))
})

test('zar 1–6 arasında ve dengelidir, Math.random kullanmaz', () => {
  const random = vi.spyOn(Math, 'random')
  const counts = [0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 60_000; i++) counts[rollDie()]!++
  expect(random).not.toHaveBeenCalled()
  expect(counts[0]).toBe(0)
  // Beklenen 10 000, standart sapma yaklaşık 91. Sınır yedi sapmadır.
  for (const count of counts.slice(1)) expect(Math.abs(count - 10_000)).toBeLessThan(640)
})
