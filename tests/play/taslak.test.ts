import { describe, expect, it } from 'vitest'
import { applyAction, initialBoard, initialState, legalTurns, type Board, type Dice, type GameState } from '@/game'
import { emptyDraft, reduceDraft, viewDraft, type Draft, type DraftEvent, type Turn } from '@/play/draft'
import { position, seeded, write } from '../game/yardimci'

const turnOf = (board: Board, dice: Dice): Turn => ({ board, player: 'A', dice })
const run = (turn: Turn, ...events: DraftEvent[]) => events.reduce<Draft>((draft, event) => reduceDraft(turn, draft, event), emptyDraft)
const tap = (at: number | 'bar' | 'off' | null): DraftEvent => ({ type: 'tap', at })
const played = (draft: Draft) => write(draft.moves.flat())
const opening = turnOf(initialBoard, [3, 1])

describe('dokun, seç, oyna', () => {
  it('pulu seçer, hedefleri verir, hedefe dokununca oynar', () => {
    const selected = run(opening, tap(8))
    expect(viewDraft(opening, selected)).toMatchObject({ selected: 8, remaining: [3, 1], complete: false })
    expect(viewDraft(opening, selected).targets.map(target => target.to).sort()).toEqual([4, 5, 7])
    const moved = run(opening, tap(8), tap(5), tap(6), tap(5))
    expect(played(moved)).toBe('8/5(3) 6/5(1)')
    expect(viewDraft(opening, moved)).toMatchObject({ complete: true, sources: [], targets: [], remaining: [] })
    expect(viewDraft(opening, moved).path).toHaveLength(3)
  })

  it('aynı pula ikinci dokunuş seçimi bırakır, geçersiz yer hamle üretmez', () => {
    expect(run(opening, tap(8), tap(8))).toEqual(emptyDraft)
    expect(run(opening, tap(8), tap(20))).toEqual(emptyDraft)
    expect(run(opening, tap(12), tap(null), tap('off'), tap('bar'))).toEqual(emptyDraft)
    expect(run(opening, tap(8), tap(6))).toMatchObject({ selected: 6, moves: [] })
  })

  it('sürüklenen pul geçersiz yere bırakılınca taslak değişmez', () => {
    const first = run(opening, { type: 'move', from: 8, to: 5 })
    expect(played(first)).toBe('8/5(3)')
    for (const to of [null, 9, 12, 'off'] as const) expect(reduceDraft(opening, first, { type: 'move', from: 6, to })).toEqual(first)
    expect(reduceDraft(opening, first, { type: 'move', from: 12, to: 11 })).toEqual(first)
  })

  it('geri al her dokunuşu tek tek siler, boş taslakta etkisizdir', () => {
    const both = run(opening, tap(8), tap(4))
    expect(played(both)).toBe('8/5(3) 5/4(1)')
    expect(reduceDraft(opening, both, { type: 'undo' })).toEqual(emptyDraft)
    const two = run(opening, tap(8), tap(5), tap(6), tap(5), { type: 'undo' })
    expect(played(two)).toBe('8/5(3)')
    expect(run(opening, { type: 'undo' })).toEqual(emptyDraft)
  })

  it('seçilen zar önce oynanır, oynanamayan zar seçilemez', () => {
    const one = run(opening, { type: 'die', die: 1 }, tap(8))
    expect(viewDraft(opening, one).targets.map(target => target.to)).toEqual([7, 4])
    expect(run(opening, { type: 'die', die: 1 }, { type: 'die', die: 1 })).toEqual(emptyDraft)
    expect(run(opening, { type: 'die', die: 5 })).toEqual(emptyDraft)
  })
})

describe('yol seçimi', () => {
  it('sonuç aynıysa sormaz, ara kırık farkı varsa oyuncuya bırakır', () => {
    expect(viewDraft(opening, run(opening, tap(24))).targets.find(target => target.to === 20)?.routes).toHaveLength(1)
    const turn = turnOf(position({ 13: 1, 6: 14 }, { 10: 1, 1: 2 }), [3, 1])
    const asked = run(turn, tap(13), tap(9))
    expect(asked.choice?.routes.map(route => [write(route.steps), route.hits])).toEqual([['13/10(3) 10/9(1)', true], ['13/12(1) 12/9(3)', false]])
    expect(asked.moves).toEqual([])
    expect(played(reduceDraft(turn, asked, { type: 'choose', route: asked.choice!.routes[1]! }))).toBe('13/12(1) 12/9(3)')
    expect(reduceDraft(turn, asked, tap(9))).toEqual(emptyDraft)
    expect(run(turn, { type: 'die', die: 1 }, tap(13), tap(9)).choice).toBeNull()
  })

  it('toplamada hangi zarın harcanacağını sorar, gereksiz uzun yolu sormaz', () => {
    const turn = turnOf(position({ 2: 4 }, { 24: 2 }), [6, 3])
    expect(run(turn, tap(2), tap('off')).choice?.routes.map(route => write(route.steps))).toEqual(['2/off(6)', '2/off(3)'])
    const near = turnOf(position({ 5: 3 }, { 24: 2 }), [6, 1])
    expect(played(run(near, tap(5), tap('off')))).toBe('5/off(6)')
  })
})

it('kırık pul kendiliğinden seçilir ve yalnız o oynanır', () => {
  const turn = turnOf(position({ bar: 1, 8: 3 }, { 24: 1, 1: 2 }), [6, 1])
  expect(viewDraft(turn, emptyDraft)).toMatchObject({ selected: 'bar', sources: ['bar'] })
  expect(viewDraft(turn, emptyDraft).targets.find(target => target.to === 24)).toMatchObject({ hits: true })
  expect(run(turn, tap(8))).toEqual(emptyDraft)
  expect(played(run(turn, tap(19)))).toBe('bar/19(6)')
})

it('rastgele dokunuşlarla açılıştan son pula kadar yalnız yasal turlar çıkar', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const random = seeded(seed)
    let state: GameState = initialState
    let turns = 0
    const apply = (action: Parameters<typeof applyAction>[1]) => {
      const applied = applyAction(state, action)
      if (!applied.ok) throw new Error(`tohum ${seed} · tur ${turns} · ${applied.error.code}`)
      state = applied.state
    }
    while (state.phase !== 'over') {
      if (state.phase === 'opening') apply({ type: 'opening', dice: { A: random.die(), B: random.die() } })
      else if (state.phase === 'roll') apply({ type: 'roll', player: state.player, dice: random.dice() })
      else {
        const turn: Turn = state
        let draft = emptyDraft
        for (let i = 0; !viewDraft(turn, draft).complete; i++) {
          if (i > 400) throw new Error(`tohum ${seed} · tur ${turns} · taslak tamamlanamadı`)
          const { sources, targets } = viewDraft(turn, draft)
          const noise = random.pick<DraftEvent>([tap(random.pick([null, 'bar', 'off', 3, 12, 20])), { type: 'undo' }, { type: 'die', die: random.die() }, { type: 'cancel' }])
          const useful = draft.choice ? { type: 'choose' as const, route: random.pick(draft.choice.routes) }
            : targets.length > 0 ? tap(random.pick(targets).to) : tap(random.pick(sources))
          draft = reduceDraft(turn, draft, random.die() === 1 ? noise : useful)
        }
        const steps = draft.moves.flat()
        if (turns % 7 === 0) expect(legalTurns(turn.board, turn.player, turn.dice).map(write)).toContain(write(steps))
        apply({ type: 'turn', player: turn.player, steps })
        turns++
      }
    }
    expect(turns).toBeGreaterThan(15)
  }
})
