import { describe, expect, it } from 'vitest'
import {
  applyAction, distinctTurns, encodeState, initialBoard, initialState, legalTurns, parseAction, parseState, pipCount, playSteps, replay,
  type Action, type Board, type Color, type Dice, type GameState,
} from '@/game'
import { mirrorBoard, mirrorStep, otherColor, position, read, seeded, write } from './yardimci'

/** Senaryolar A için yazılır, B için aynalanıp sonuç A gözüne geri çevrilir. */
const sides = (['A', 'B'] as const).map(color => {
  const own = (board: Board) => (color === 'A' ? board : mirrorBoard(board))
  const steps = (text: string) => read(text).map(step => (color === 'A' ? step : mirrorStep(step)))
  const show = (turn: ReturnType<typeof read>) => write(color === 'A' ? turn : turn.map(mirrorStep))
  return {
    color,
    turns: (board: Board, dice: Dice) => legalTurns(own(board), color, dice).map(show).sort(),
    play: (board: Board, dice: Dice, text: string) => {
      const played = playSteps(own(board), color, dice, steps(text))
      return played.ok
        ? { board: own(played.draft.board), remaining: played.draft.remaining, next: played.draft.next.map(step => show([step])).sort() }
        : played.error
    },
    state: (board: Board, dice?: Dice): GameState =>
      dice ? { phase: 'move', board: own(board), player: color, dice } : { phase: 'roll', board: own(board), player: color },
    turn: (text: string): Action => ({ type: 'turn', player: color, steps: steps(text) }),
    roll: (dice: Dice): Action => ({ type: 'roll', player: color, dice }),
  }
})

it('açılış dizilişi iki renkte de 15 pul ve 167 pip taşır, birbirinin aynasıdır', () => {
  expect(initialBoard).toEqual(position({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 1: 2, 12: 5, 17: 3, 19: 5 }))
  expect([pipCount(initialBoard, 'A'), pipCount(initialBoard, 'B')]).toEqual([167, 167])
  expect(mirrorBoard(initialBoard)).toEqual(initialBoard)
})

describe('açılış zarı', () => {
  const open = (A: number, B: number) => applyAction(initialState, { type: 'opening', dice: { A, B } } as Action)

  it('eşitlikte tekrar ister, sonra büyük atan aynı iki sayıyla oynar', () => {
    expect(open(4, 4)).toEqual({ ok: true, state: initialState, passed: false })
    expect(open(5, 2)).toMatchObject({ state: { phase: 'move', player: 'A', dice: [5, 2] } })
    expect(open(1, 6)).toMatchObject({ state: { phase: 'move', player: 'B', dice: [1, 6] } })
  })

  it('oyun başladıktan sonra tekrarlanamaz, açılmadan zar atılamaz', () => {
    const opened = open(5, 2)
    if (!opened.ok) throw new Error('açılış')
    const wrongPhase = { ok: false, error: { code: 'wrongPhase' } }
    expect(applyAction(opened.state, { type: 'opening', dice: { A: 6, B: 1 } })).toEqual(wrongPhase)
    expect(applyAction(opened.state, { type: 'roll', player: 'A', dice: [6, 6] })).toEqual(wrongPhase)
    expect(applyAction(initialState, { type: 'roll', player: 'A', dice: [6, 1] })).toEqual(wrongPhase)
    expect(applyAction(initialState, { type: 'turn', player: 'A', steps: [] })).toEqual(wrongPhase)
  })
})

describe.each(sides)('$color için kurallar', ({ turns, play, state, turn, roll, color }) => {
  const other = otherColor(color)

  describe('zorunlu pozisyonlar', () => {
    it('iki giriş de açık ama devamı kapalıysa büyük zarla girer', () => {
      const board = position({ bar: 1 }, { 18: 2 })
      expect(turns(board, [6, 1])).toEqual(['bar/19(6)'])
      expect(turns(board, [1, 6])).toEqual(['bar/19(6)'])
      expect(play(board, [6, 1], 'bar/24(1)')).toEqual({ code: 'illegalStep', index: 0 })
    })

    it('kapalı giriş varken açık zarla girip öbürünü oynar', () => {
      expect(turns(position({ bar: 1 }, { 19: 2 }), [6, 1])).toEqual(['bar/24(1) 24/18(6)'])
    })

    it('iki giriş de kapalıysa başka pul oynanamaz, tek pas olur', () => {
      const board = position({ bar: 1, 8: 3 }, { 19: 2, 24: 2 })
      expect(turns(board, [6, 1])).toEqual([])
      expect(applyAction(state(board), roll([6, 1]))).toEqual({
        ok: true, passed: true, state: { phase: 'roll', board: state(board).board, player: other },
      })
    })

    it('önce kırar, sonra toplar ve iki adımda kazanır', () => {
      const board = position({ 6: 1 }, { 3: 1 })
      expect(turns(board, [3, 3])).toEqual(['6/3(3) 3/off(3)'])
      expect(applyAction(state(board, [3, 3]), turn('6/3(3) 3/off(3)'))).toMatchObject({
        ok: true, state: { phase: 'over', board: { bar: { [other]: 1 } }, result: { winner: color, kind: 'normal', points: 1 } },
      })
    })

    it('büyük zar en uzaktaki puldan önce yakındakini toplayamaz', () => {
      const board = position({ 5: 1, 2: 1 }, { 20: 1 })
      expect(play(board, [6, 1], '')).toMatchObject({ next: ['2/1(1)', '5/4(1)', '5/off(6)'] })
      expect(play(board, [6, 1], '2/off(6)')).toEqual({ code: 'illegalStep', index: 0 })
      expect(turns(board, [6, 1])).toEqual(['2/1(1) 5/off(6)', '5/4(1) 4/off(6)', '5/off(6) 2/1(1)'])
    })

    it('iki zarın toplamı kapalı ara haneleri atlayamaz', () => {
      expect(turns(position({ 8: 1 }, { 5: 2, 6: 2 }), [3, 2])).toEqual([])
    })
  })

  it('iki kırık varken ikisi de girmeden başka pul oynamaz', () => {
    expect(turns(position({ bar: 2, 8: 3 }, { 1: 2 }), [6, 1])).toEqual(['bar/19(6) bar/24(1)', 'bar/24(1) bar/19(6)'])
    expect(turns(position({ bar: 2, 8: 3 }, { 19: 2 }), [6, 1])).toEqual(['bar/24(1)'])
    const doubles = play(position({ bar: 2, 8: 1 }, { 1: 2 }), [2, 2], 'bar/23(2) bar/23(2)')
    expect(doubles).toMatchObject({ remaining: [2, 2], next: ['23/21(2)', '8/6(2)'] })
  })

  it('çift zar dört kullanım verir, kısmi çiftte mümkün olan en fazla adım zorunludur', () => {
    expect(turns(position({ 24: 1 }, { 1: 2 }), [1, 1])).toEqual(['24/23(1) 23/22(1) 22/21(1) 21/20(1)'])
    const partial = position({ 19: 1, 13: 1 }, { 1: 2 })
    expect(turns(partial, [6, 6])).toEqual(['13/7(6) 19/13(6) 13/7(6)', '19/13(6) 13/7(6) 13/7(6)'])
    expect(applyAction(state(partial, [6, 6]), turn('19/13(6) 13/7(6)'))).toEqual({ ok: false, error: { code: 'incompleteTurn' } })
  })

  it('zarın sırası sonucu değiştirir, yalnız iki zarı da kullanan sıra kalır', () => {
    expect(turns(position({ 24: 1 }, { 20: 2 }), [4, 1])).toEqual(['24/23(1) 23/19(4)'])
    // 8/3 tek başına açık, ama ardından 6 oynanamaz.
    const board = position({ 13: 1, 8: 1 }, { 7: 2 })
    expect(turns(board, [6, 5])).toEqual(['13/8(5) 8/2(6)', '8/2(6) 13/8(5)'])
    expect(play(board, [6, 5], '8/3(5)')).toEqual({ code: 'illegalStep', index: 0 })
  })

  it('iki zardan yalnız biri kullanılabiliyorsa büyük zar zorunludur', () => {
    expect(turns(position({ 24: 1 }, { 19: 2 }), [4, 1])).toEqual(['24/20(4)'])
  })

  it('yalnız küçük zar oynanabiliyorsa küçük zar geçerlidir', () => {
    expect(turns(position({ 24: 1 }, { 18: 2, 17: 2 }), [6, 1])).toEqual(['24/23(1)'])
  })

  it('tek rakip pulu kırıp bara çıkarır', () => {
    const board = position({ 8: 1 }, { 5: 1, 1: 2 })
    expect(play(board, [3, 1], '8/5(3)')).toMatchObject({ board: position({ 5: 1 }, { bar: 1, 1: 2 }), remaining: [1] })
  })

  describe('toplama', () => {
    it('dışarıda pul varken kapalı, o pul eve girince aynı turda açıktır', () => {
      expect(turns(position({ 7: 1, 1: 1 }, { 24: 2 }), [1, 1])).toContain('7/6(1) 1/off(1) 6/5(1) 5/4(1)')
      expect(play(position({ 7: 1, 1: 1 }, { 24: 2 }), [1, 1], '1/off(1)')).toEqual({ code: 'illegalStep', index: 0 })
    })

    it('toplarken kırılan oyuncu pulunu eve döndürmeden toplayamaz', () => {
      const board = position({ bar: 1, 2: 2 }, { 1: 1 })
      expect(turns(board, [2, 1])).toEqual(['bar/23(2) 23/22(1)', 'bar/24(1) 24/22(2)', 'bar/23(2) 2/1(1)'].sort())
      expect(play(board, [2, 1], 'bar/23(2) 2/off(2)')).toEqual({ code: 'illegalStep', index: 1 })
    })

    it('tek pul kalınca da iki zarı kullanan yol zorunludur, el yine aynı turda biter', () => {
      expect(turns(position({ 5: 1 }, { 20: 1 }), [6, 1])).toEqual(['5/4(1) 4/off(6)'])
      expect(turns(position({ 2: 1 }, { 20: 1 }), [6, 3])).toEqual(['2/off(6)'])
    })

    it('on beş pul dört turda toplanır, el on beşinci pulda biter', () => {
      const off = [4, 8, 12, 15]
      let board = position({ 1: 15 }, { 24: 14 })
      const phases = off.map((total, i) => {
        const taken = total - (off[i - 1] ?? 0)
        const played = applyAction(state(board, [1, 1]), turn(Array(taken).fill('1/off(1)').join(' ')))
        if (!played.ok) throw new Error('tur')
        expect(played.state.board.off[color]).toBe(total)
        board = position({ 1: 15 - total }, { 24: 14 })
        expect(played.state.board).toEqual(state(board).board)
        return played.state.phase
      })
      expect(phases).toEqual(['roll', 'roll', 'roll', 'over'])
    })
  })

  describe('kazanma türleri', () => {
    const win = (rival: Parameters<typeof position>[1]) => {
      const applied = applyAction(state(position({ 1: 1 }, rival), [2, 1]), turn('1/off(2)'))
      return applied.ok && applied.state.phase === 'over' ? applied.state.result : applied
    }

    it.each([
      ['bir pul toplamış', { 24: 14 }, 'normal', 1],
      ['toplamış ama barda', { bar: 1, 24: 13 }, 'normal', 1],
      ['hiç toplamamış', { 24: 15 }, 'mars', 2],
      ['kazananın evinin hemen dışında', { 7: 1, 24: 14 }, 'mars', 2],
      ['barda', { bar: 1, 24: 14 }, 'katmerli', 3],
      ['kazananın evinde', { 6: 1, 24: 14 }, 'katmerli', 3],
    ] as const)('%s rakibe karşı %s', (_, rival, kind, points) => {
      expect(win(rival)).toEqual({ winner: color, kind, points })
    })

    it('biten el salt okunurdur', () => {
      const over = applyAction(state(position({ 1: 1 }, { 24: 15 }), [2, 1]), turn('1/off(2)'))
      if (!over.ok) throw new Error('tur')
      for (const action of [roll([1, 2]), turn('1/off(1)'), { type: 'opening', dice: { A: 1, B: 2 } } as const]) {
        expect(applyAction(over.state, action)).toEqual({ ok: false, error: { code: 'wrongPhase' } })
      }
    })
  })

  it('hatalı turu nedeniyle reddeder, durumu değiştirmez', () => {
    const before = state(initialBoard, [3, 1])
    const copy = structuredClone(before)
    const reject = (action: Action) => {
      const applied = applyAction(before, action)
      return applied.ok ? 'kabul' : applied.error
    }
    expect(reject(turn(''))).toEqual({ code: 'incompleteTurn' })
    expect(reject(turn('8/5(3)'))).toEqual({ code: 'incompleteTurn' })
    expect(reject(turn('8/5(3) 8/5(3)'))).toEqual({ code: 'illegalStep', index: 1 })
    expect(reject(turn('8/5(3) 6/5(1) 6/5(1)'))).toEqual({ code: 'illegalStep', index: 2 })
    expect(reject(turn('8/4(3)'))).toEqual({ code: 'illegalStep', index: 0 })
    expect(reject(turn('5/8(3)'))).toEqual({ code: 'illegalStep', index: 0 })
    expect(reject(turn('12/11(1)'))).toEqual({ code: 'illegalStep', index: 0 })
    expect(reject({ ...turn('8/5(3) 6/5(1)'), player: other } as Action)).toEqual({ code: 'wrongPlayer' })
    expect(applyAction(state(initialBoard), { type: 'roll', player: other, dice: [1, 2] })).toEqual({ ok: false, error: { code: 'wrongPlayer' } })
    expect(before).toEqual(copy)
    expect(reject(turn('8/5(3) 6/5(1)'))).toBe('kabul')
  })
})

describe('kayıt', () => {
  const actions: Action[] = [
    { type: 'opening', dice: { A: 2, B: 2 } },
    { type: 'opening', dice: { A: 3, B: 1 } },
    { type: 'turn', player: 'A', steps: read('8/5(3) 6/5(1)') },
    { type: 'roll', player: 'B', dice: [6, 6] },
  ]

  it('eylemlerden aynı durumu kurar, bozuk eylemin yerini bildirir', () => {
    expect(replay(actions)).toMatchObject({ ok: true, state: { phase: 'move', player: 'B', dice: [6, 6] } })
    expect(replay([])).toEqual({ ok: true, state: initialState })
    expect(replay(actions.toSpliced(2, 1))).toEqual({ ok: false, index: 2, error: { code: 'wrongPhase' } })
  })

  it('durum ve eylem JSON üzerinden aynen döner, JSONB alan sırası önemsizdir', () => {
    const played = replay(actions)
    if (!played.ok) throw new Error('tekrar')
    const { v, ...rest } = JSON.parse(JSON.stringify(encodeState(played.state)))
    expect(parseState({ ...Object.fromEntries(Object.entries(rest).reverse()), v })).toEqual(played.state)
    expect(actions.map(action => parseAction(JSON.parse(JSON.stringify(action))))).toEqual(actions)
    expect(parseState({ ...encodeState(initialState), board: JSON.parse(
      `{"off":{"B":0,"A":0},"bar":{"B":0,"A":0},"points":${JSON.stringify(initialBoard.points)}}`) })).toEqual(initialState)
  })

  it('bozuk durumu okumaz', () => {
    const base = { v: 1, phase: 'roll', player: 'A' as Color, board: initialBoard }
    const over = { v: 1, phase: 'over', board: position({}, { 24: 15 }), result: { winner: 'A', kind: 'mars', points: 2 } }
    const blocked = position({ bar: 1 }, { 19: 2, 24: 2 })
    expect(parseState(base)).not.toBeNull()
    expect(parseState({ ...over, result: { winner: 'B', kind: 'katmerli', points: 3 } })).toMatchObject({ result: over.result })
    expect([
      null, [], 'roll', { ...base, v: 2 }, { ...base, player: 'C' }, { ...base, phase: 'bitti' }, { ...base, phase: 'over' },
      { ...base, board: { ...initialBoard, points: initialBoard.points.slice(1) } },
      { ...base, board: { ...initialBoard, points: initialBoard.points.with(0, -3) } },
      { ...base, board: { ...initialBoard, points: initialBoard.points.with(0, -2.5) } },
      { ...base, board: { ...initialBoard, bar: { A: -1, B: 0 }, off: { A: 1, B: 0 } } },
      { ...base, phase: 'opening', board: position({ 1: 1 }, { 24: 1 }) },
      { ...base, board: over.board },
      { ...base, phase: 'move' }, { ...base, phase: 'move', dice: [0, 7] }, { ...base, phase: 'move', dice: [1, 2, 3] },
      { ...base, phase: 'move', dice: [6, 1], board: blocked },
    ].map(parseState).filter(parsed => parsed !== null)).toEqual([])
  })

  it('biçimi bozuk eylemi okumaz', () => {
    const step = { from: 8, to: 5, die: 3 }
    const turn = (steps: unknown) => ({ type: 'turn', player: 'A', steps })
    expect([
      null, {}, { type: 'pas', player: 'A' }, { type: 'opening', dice: [1, 2] }, { type: 'opening', dice: { A: 1 } },
      { type: 'roll', player: 'A', dice: [1] }, { type: 'roll', dice: [1, 2] }, { type: 'roll', player: 'A', dice: ['1', 2] },
      turn(null), turn([null]), turn([{ ...step, from: 0 }]), turn([{ ...step, to: 25 }]), turn([{ ...step, die: 7 }]),
      turn([{ ...step, from: 'off' }]), turn([step, step, step, step, step]),
    ].map(parseAction).filter(parsed => parsed !== null)).toEqual([])
  })
})

describe.each(['A', 'B'] as const)('%s için tekrarsız turlar', color => {
  const key = (board: Board) => JSON.stringify(board)
  const after = (board: Board, dice: Dice, steps: ReturnType<typeof read>) => {
    const played = playSteps(board, color, dice, steps)
    if (!played.ok || played.draft.next.length > 0) throw new Error('Tam yasal olmayan tur')
    return key(played.draft.board)
  }

  it('bütün yasal turlarla aynı son tahtaları, her birini bir kez verir', () => {
    const random = seeded(color === 'A' ? 11 : 12)
    let state: GameState = initialState
    for (let turn = 0; turn < 60; turn++) {
      if (state.phase === 'over') state = initialState
      const dice = random.dice()
      const all = new Set(legalTurns(state.board, color, dice).map(steps => after(state.board, dice, steps)))
      const distinct = distinctTurns(state.board, color, dice)
      expect(distinct.map(({ board }) => key(board)).sort()).toEqual([...all].sort())
      expect(distinct.map(({ steps }) => after(state.board, dice, [...steps]))).toEqual(distinct.map(({ board }) => key(board)))
      // Konum iki renk sırayla oynadıkça ilerler.
      const player = turn % 2 ? 'B' : 'A'
      const next = distinctTurns(state.board, player, dice)
      const moved: GameState = { phase: 'move', board: state.board, player, dice }
      if (next.length === 0) continue
      const result = applyAction(moved, { type: 'turn', player, steps: random.pick(next).steps })
      if (!result.ok) throw new Error(result.error.code)
      state = result.state
    }
  })
})
