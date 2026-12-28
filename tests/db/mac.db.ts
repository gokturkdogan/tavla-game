import { eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { encodeState, legalTurns } from '@/game'
import { transact } from '@/server/db/client'
import { matchEvents, matches, matchPlayers, playerSlots, queueEntries } from '@/server/db/schema'
import type { MatchEvent } from '@/server/match/events'
import { CorruptMatchError, createMatch, lockMatch, recordEvents, replayMatch, type StoredMatch } from '@/server/match/store'
import { seeded } from '../game/yardimci'
import { addUser, rejection, testDatabase } from './ortam'

const db = testDatabase()
const deadline = () => new Date(Date.now() + 90_000)
const opening: MatchEvent = { type: 'opening', dice: { A: 6, B: 1 } }

let ali: string, vera: string, matchId: string
beforeEach(async () => {
  [ali, vera] = [await addUser(db.app), await addUser(db.app)]
  matchId = await transact(db.app, tx => createMatch(tx, { A: ali, B: vera }))
})

const play = (choose: (match: StoredMatch) => MatchEvent[]) => transact(db.app, async tx => {
  const match = await lockMatch(tx, matchId)
  return recordEvents(tx, match!, choose(match!), deadline())
})
const row = async () => (await db.app.select().from(matches).where(eq(matches.id, matchId)))[0]!
const eventCount = () => db.app.$count(matchEvents, eq(matchEvents.matchId, matchId))
const slotCount = () => db.app.$count(playerSlots, eq(playerSlots.matchId, matchId))

test('açılıştan sona tam el: durum, olay, sonuç ve yer kayıtları birlikte ilerler', async () => {
  const random = seeded(8)
  let match = await play(() => [opening])
  while (!match.ending) {
    match = await play(({ state }) => {
      if (state.phase === 'roll') return [{ type: 'roll', player: state.player, dice: random.dice() }]
      if (state.phase !== 'move') throw new Error('Beklenmeyen aşama')
      return [{ type: 'turn', player: state.player, steps: random.pick(legalTurns(state.board, state.player, state.dice)) }]
    })
  }
  const saved = await row()
  expect(saved).toMatchObject({ status: 'finished', phase: 'over', turn: null, deadlineAt: null, rulesVersion: 1, endReason: 'board', winner: match.ending.winner, winKind: match.ending.kind })
  expect(saved.revision).toBe(await eventCount())
  expect(await slotCount()).toBe(0)
  expect((await db.app.select().from(matchPlayers).where(eq(matchPlayers.matchId, matchId))).map(player => player.matchStatus)).toEqual(['finished', 'finished'])

  const replayed = await replayMatch(db.app, matchId)
  expect(replayed).toEqual({ state: match.state, ending: match.ending, revision: saved.revision })
  expect(saved.state).toEqual(JSON.parse(JSON.stringify(encodeState(replayed.state))))

  // Biten maç salt okunurdur, oyuncular yeni maça girebilir.
  await expect(play(() => [{ type: 'resign', player: 'A', kind: 'normal' }])).rejects.toThrow(CorruptMatchError)
  await transact(db.app, tx => createMatch(tx, { A: vera, B: ali }, matchId))
})

test('teslim ve süre aşımı tahtayı bozmadan maçı kapatır ve olaylardan aynen kurulur', async () => {
  await play(() => [opening])
  const { ending } = await play(() => [{ type: 'timeout', player: 'A', kind: 'mars' }])
  expect(ending).toEqual({ winner: 'B', kind: 'mars', reason: 'timeout' })
  expect(await row()).toMatchObject({ status: 'finished', phase: 'move', winner: 'B', points: 2, endReason: 'timeout', revision: 2 })
  expect((await replayMatch(db.app, matchId)).ending).toEqual(ending)
  expect(await slotCount()).toBe(0)
})

describe('yarım kalan yazma', () => {
  test('olaylar yazıldıktan sonra çıkan hata her şeyi geri alır', async () => {
    await play(() => [opening])
    const before = await row()
    const failed = transact(db.app, async tx => {
      const match = await lockMatch(tx, matchId)
      const finished = await recordEvents(tx, match!, [{ type: 'resign', player: 'A', kind: 'normal' }], deadline())
      expect(finished.ending).not.toBeNull()
      throw new Error('commit öncesi çöktü')
    })
    await expect(failed).rejects.toThrow('commit öncesi çöktü')
    expect(await row()).toEqual(before)
    expect([await eventCount(), await slotCount()]).toEqual([1, 2])
  })

  test('kurulum yarıda kalırsa kuyruktaki yer korunur', async () => {
    const bekleyen = await addUser(db.app)
    const [entry] = await db.app.insert(queueEntries).values({ userId: bekleyen, expiresAt: deadline() }).returning()
    await db.app.insert(playerSlots).values({ userId: bekleyen, queueEntryId: entry!.id })
    const matchCount = await db.app.$count(matches)
    expect(await rejection(transact(db.app, tx => createMatch(tx, { A: bekleyen, B: ali })))).toBe('23505 match_players_one_active_key')
    expect(await db.app.$count(matches)).toBe(matchCount)
    expect((await db.app.select().from(playerSlots).where(eq(playerSlots.userId, bekleyen)))[0]?.queueEntryId).toBe(entry!.id)
  })
})

test('aynı maça eşzamanlı yazanlar sıraya girer, açılışı yalnız biri yapar', async () => {
  const attempts = await Promise.allSettled(Array.from({ length: 5 }, () => play(() => [opening])))
  expect(attempts.filter(attempt => attempt.status === 'fulfilled')).toHaveLength(1)
  expect([(await row()).revision, await eventCount()]).toEqual([1, 1])
})

test('üretilen sütun elle yazılamaz, durumla çelişen satır giremez', async () => {
  await play(() => [opening])
  const change = (assignment: string) => rejection(db.app.execute(sql`update matches set ${sql.raw(assignment)} where id = ${matchId}`))
  expect(await change("turn = 'B'")).toBe('428C9')
  expect(await change('deadline_at = null')).toBe('23514 matches_deadline_check')
  expect(await change("winner = 'A'")).toBe('23514 matches_result_check')
  expect(await change("state = '{}'")).toBe('23502')
  expect(await change("state = jsonb_set(state, '{phase}', '\"over\"') - 'player', deadline_at = null")).toMatch(/^23514 /)
  expect(await change("status = 'finished', deadline_at = null, winner = 'A', win_kind = 'mars', points = 3, end_reason = 'resign', finished_at = now()")).toBe('23514 matches_points_check')
  // Yer kayıtları dururken maç kapanamaz.
  expect(await change("status = 'finished', deadline_at = null, winner = 'A', win_kind = 'mars', points = 2, end_reason = 'resign', finished_at = now()")).toBe('23503 player_slots_match_fkey')
})

test('bozuk kayıt okunmaz', async () => {
  await db.app.update(matches).set({ state: { v: 1, phase: 'opening', board: {} } }).where(eq(matches.id, matchId))
  await expect(transact(db.app, tx => lockMatch(tx, matchId))).rejects.toThrow(CorruptMatchError)
})
