import { describe, expect, it } from 'vitest'
import { applyAction, initialState, legalTurns, type Action, type GameState } from '@/game'
import type { MatchEvent, MatchView } from '@/play/match-view'
import { latest, MAX_FRAMES, receive, settle, skip, startPlayback, type Playback } from '@/play/playback'
import { addGains, gainsOf, noScores, type Scores } from '@/play/rewards'
import { seeded } from '../game/yardimci'

/** Sunucunun maçı: her sürümün görüntüsü ve onu doğuran olay. */
function record(seed: number, length: number): { view: (revision: number) => MatchView; since: (revision: number, to: number) => MatchEvent[] } {
  const dice = seeded(seed)
  const events: Action[] = []
  const states: GameState[] = [initialState]
  while (events.length < length) {
    const state = states.at(-1)!
    if (state.phase === 'over') break
    const event: Action = state.phase === 'opening' ? { type: 'opening', dice: { A: 5, B: 2 } }
      : state.phase === 'roll' ? { type: 'roll', player: state.player, dice: dice.dice() }
        : { type: 'turn', player: state.player, steps: dice.pick(legalTurns(state.board, state.player, state.dice)) }
    const result = applyAction(state, event)
    if (!result.ok) throw new Error('kayıt bozuk')
    events.push(event)
    states.push(result.state)
  }
  const player = { name: 'x', avatar: 'nazar', frame: null, effect: null, checkers: null, dice: null, board: null } as const
  const scores = events.reduce<Scores[]>((all, event, index) => [...all, addGains(all[index]!, gainsOf(states[index]!, event, states[index + 1]!, index + 1))], [noScores])
  return {
    view(revision) {
      const at = events.slice(0, revision).findLastIndex(event => event.type !== 'turn')
      const thrown = events[at]
      return {
        id: 'm', revision, state: states[revision]!, ending: null, last: events[revision - 1] ?? null, seat: 'A', remainingMs: 30_000,
        roll: !thrown || thrown.type === 'turn' ? null
          : thrown.type === 'opening' ? { id: at + 1, dice: [thrown.dice.A, thrown.dice.B], colors: ['A', 'B'] }
            : { id: at + 1, dice: thrown.dice, colors: [thrown.player, thrown.player] },
        players: { A: player, B: player }, base: { A: 100, B: 0 }, scores: scores[revision]!, treats: [], says: [],
      }
    },
    since: (revision, to) => events.slice(revision, to),
  }
}
const { view, since } = record(12, 40)
const rested = (revision: number): Playback => settle(startPlayback(view(revision)))
const revisions = ({ shown, next }: Playback) => [shown, ...next].map(({ revision }) => revision)

describe('kaydedilmiş sonucu oynatma', () => {
  it('iki sorgu arasındaki zar ile hamleyi sırayla gösterir, aradaki kare sunucununkiyle aynıdır', () => {
    let playback = receive(rested(2), view(4), since(2, 4))
    expect(revisions(playback)).toEqual([3, 4])
    expect(playback).toMatchObject({ moving: true, still: false })
    const { state, roll, last } = playback.shown
    expect({ state, roll, last }).toEqual({ state: view(3).state, roll: view(3).roll, last: view(3).last })
    playback = settle(playback)
    expect(playback.shown).toMatchObject(view(4))
    expect(settle(playback)).toMatchObject({ moving: false, still: false })
  })

  it('her kare kendi kazancını ve o ana kadarki puanı taşır', () => {
    for (let revision = 2; revision + 2 <= 40; revision += 2) {
      const { shown, next } = receive(rested(revision), view(revision + 2), since(revision, revision + 2))
      const frames = [shown, ...next]
      expect(frames.map(({ scores }) => scores)).toEqual([view(revision + 1).scores, view(revision + 2).scores])
      expect(frames.reduce((scores, { gains = [] }) => addGains(scores, gains), view(revision).scores)).toEqual(view(revision + 2).scores)
    }
  })

  it('kendi komutunun olaysız yanıtında kazanç gösterilir, hamle yeniden oynatılmaz', () => {
    for (let revision = 2; revision < 40; revision++) {
      const { shown } = receive(rested(revision), view(revision + 1))
      expect(shown.path).toBeUndefined()
      expect(addGains(view(revision).scores, shown.gains!)).toEqual(view(revision + 1).scores)
    }
  })

  it('eski ve yinelenen sürümü atar', () => {
    const playback = rested(6)
    expect(receive(playback, view(6))).toBe(playback)
    expect(receive(playback, view(4), since(2, 4))).toBe(playback)
  })

  it('hareket sürerken gelen sürüm sıraya girer, komut yine son sürümle gider', () => {
    const playback = receive(startPlayback(view(2)), view(3), since(2, 3))
    expect(revisions(playback)).toEqual([2, 3])
    expect(latest(playback).revision).toBe(3)
  })

  it('olay eksikse aradakini uydurmaz, son görüntüye geçer', () => {
    expect(revisions(receive(rested(2), view(5), since(3, 5)))).toEqual([5])
    expect(revisions(receive(rested(2), view(5)))).toEqual([5])
    expect(revisions(receive(rested(2), view(4), [since(3, 4)[0]!, since(2, 3)[0]!]))).toEqual([4])
  })

  it('kuyruk sınırını aşan ekran sessizce son duruma geçer', () => {
    const full = receive(startPlayback(view(2)), view(2 + MAX_FRAMES), since(2, 2 + MAX_FRAMES))
    expect(full.next).toHaveLength(MAX_FRAMES)
    const over = receive(full, view(3 + MAX_FRAMES), since(2 + MAX_FRAMES, 3 + MAX_FRAMES))
    expect(revisions(over)).toEqual([3 + MAX_FRAMES])
    expect(over.still).toBe(true)
  })

  it('arka plandan dönünce kaçanlar oynatılmaz, sonraki canlı olay yine oynar', () => {
    const back = receive(rested(2), view(4), since(2, 4), true)
    expect(revisions(back)).toEqual([4])
    expect(back.still).toBe(true)
    const live = receive(settle(back), view(5), since(4, 5))
    expect(live).toMatchObject({ still: false, moving: true })
    expect(live.shown).toMatchObject(view(5))
  })

  it('gizlenince yarım kalan kareler de geçmiştir', () => {
    const half = receive(startPlayback(view(2)), view(4), since(2, 4))
    expect(receive(half, view(4), [], true)).toMatchObject({ shown: view(4), next: [], still: true })
    expect(skip(half)).toMatchObject({ shown: view(4), next: [], still: true })
  })

  it('hangi aralıklarla sorulursa sorulsun iki ekran aynı son kareye varır', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const pick = seeded(seed)
      let playback = startPlayback(view(1))
      let known = 1
      while (known < 40) {
        const to = Math.min(40, known + pick.die())
        playback = receive(playback, view(to), pick.die() === 1 ? [] : since(known, to), pick.die() === 1)
        known = to
        for (let i = pick.die(); i > 2; i--) playback = settle(playback)
      }
      while (playback.moving) playback = settle(playback)
      expect(playback.shown).toMatchObject(view(40))
    }
  })

  it('hamleyi adım adım taşır: ilk tahta önceki an, son tahta sunucununki, her adım tek pul oynatır', () => {
    let turns = 0
    for (let revision = 2; revision < 40; revision++) {
      const event = since(revision, revision + 1)[0]!
      const { shown } = receive(rested(revision), view(revision + 1), [event])
      if (event.type !== 'turn') {
        expect(shown.path).toBeUndefined()
        continue
      }
      turns++
      expect(shown.path).toHaveLength(event.steps.length + 1)
      expect([shown.path!.at(0), shown.path!.at(-1)]).toEqual([view(revision).state.board, view(revision + 1).state.board])
      for (const [index, board] of shown.path!.slice(1).entries()) expect(board).not.toEqual(shown.path![index])
    }
    expect(turns).toBeGreaterThan(10)
  })

  it('adımları sunucunun tahtasına uymayan hamlede yol uydurmaz', () => {
    const revision = Array.from({ length: 38 }, (_, index) => index + 2).find(at => since(at, at + 1)[0]!.type === 'turn')!
    const bad = { type: 'turn', player: 'A', steps: [{ from: 24, die: 1, to: 1 }] } as unknown as MatchEvent
    expect(receive(rested(revision), view(revision + 1), [bad]).shown.path).toBeUndefined()
  })
})
