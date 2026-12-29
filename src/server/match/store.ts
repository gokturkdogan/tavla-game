import 'server-only'
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { colors, encodeState, parseState, type Color, type WinKind } from '@/game'
import { matchPolicy } from '@/match-policy'
import type { MatchEvent } from '@/play/match-view'
import { gainsOf, type Gain } from '@/play/rewards'
import type { Database, Transaction } from '@/server/db/client'
import { matchEvents, matches, matchPlayers, playerSlots } from '@/server/db/schema'
import { payOut, recordGains } from './earnings'
import { applyEvent, parseEvent, startPosition, type Position } from './events'

export const points = { normal: 1, mars: 2, katmerli: 3 } as const satisfies Record<WinKind, number>

export type StoredMatch = Position & { readonly id: string; readonly revision: number; readonly deadlineAt: Date | null }

/** Kayıt kendi kurallarına uymuyorsa atılır. Mesaj oyuncu verisi taşımaz. */
export class CorruptMatchError extends Error {
  override name = 'CorruptMatchError'
}

/**
 * Maçı, iki koltuğu ve oyuncuların yer kaydını birlikte açar. Bekleyen oda veya kuyruk yeri maça taşınır,
 * o kayıtların durumunu çağıran kapatır. Oyuncu başka aktif maçtaysa benzersizlik kısıtı işlemi geri aldırır.
 */
export async function createMatch(tx: Transaction, players: Readonly<Record<Color, string>>, rematchOf?: string): Promise<string> {
  const [match] = await tx.insert(matches).values({ state: encodeState(startPosition.state), rematchOf }).returning({ id: matches.id })
  if (!match) throw new Error('Maç oluşturulamadı')
  const matchId = match.id
  // Eşzamanlı iki kurulum kilitleri aynı sırada alsın diye kullanıcı kimliğine göre sıralanır.
  const seated = colors.map(seat => ({ matchId, seat, userId: players[seat] })).sort((a, b) => (a.userId < b.userId ? -1 : 1))
  await tx.insert(matchPlayers).values(seated)
  const userIds = seated.map(({ userId }) => userId)
  await tx.delete(playerSlots).where(and(inArray(playerSlots.userId, userIds), isNull(playerSlots.matchId)))
  await tx.insert(playerSlots).values(userIds.map(userId => ({ userId, matchId })))
  return matchId
}

/** Kaydı motorun türlerine çevirir. */
export function toStored(row: typeof matches.$inferSelect): StoredMatch {
  const state = parseState(row.state)
  if (!state) throw new CorruptMatchError('Maç durumu okunamadı')
  const { id, winner, winKind, endReason, revision, deadlineAt } = row
  const ending = winner && winKind && endReason ? { winner, kind: winKind, reason: endReason } : null
  return { id, state, ending, revision, deadlineAt }
}

/** Maç satırını işlem bitene kadar kilitler. Aynı maça yazan her yol önce buradan geçer. */
export async function lockMatch(tx: Transaction, id: string): Promise<StoredMatch | null> {
  const [row] = await tx.select().from(matches).where(eq(matches.id, id)).for('update')
  return row ? toStored(row) : null
}

/** Milisaniyeye aşağı yuvarlanan veritabanı saati. Kilitle aynı sorguda okunmaz, orada bekleyişten önceki an gelebilir. */
export const clock = sql<Date>`date_trunc('milliseconds', clock_timestamp())`.mapWith(matches.createdAt)

export async function databaseNow(tx: Transaction): Promise<Date> {
  const [row] = await tx.select({ now: clock }).from(sql`(select 1) as bir`)
  return row!.now
}

/** Süre yalnız sıra el değiştirince baştan başlar. Zar atmak veya yeniden bağlanmak uzatmaz. */
function nextDeadline(match: StoredMatch, { state, ending }: Position, now: Date): Date | null {
  if (ending || !('player' in state)) return null
  const sameTurn = 'player' in match.state && match.state.player === state.player
  return sameTurn ? match.deadlineAt : new Date(now.getTime() + matchPolicy.turnSeconds * 1000)
}

/**
 * Kilitli maça olayları işler. Olaylar, yeni durum, sürüm, son tarih, sonuç, kazançlar ve biten maçın yer kayıtları tek işlemde yazılır.
 * `now` kilit alındıktan sonraki `databaseNow` değeridir.
 */
export async function recordEvents(tx: Transaction, match: StoredMatch, events: readonly MatchEvent[], now: Date): Promise<StoredMatch> {
  let position: Position = match
  const gains: Gain[] = []
  for (const [index, event] of events.entries()) {
    const next = applyEvent(position, event)
    if (!next) throw new CorruptMatchError('Olay maçın durumuna uymuyor')
    gains.push(...gainsOf(position.state, event, next.state, match.revision + index + 1))
    position = next
  }
  const { state, ending } = position
  const revision = match.revision + events.length
  const deadlineAt = nextDeadline(match, position, now)

  await tx.insert(matchEvents).values(events.map((payload, index) => ({ matchId: match.id, revision: match.revision + index + 1, payload })))
  // Yer kaydı yalnız aktif maça bağlanabildiği için maç kapanmadan önce bırakılır.
  if (ending) await tx.delete(playerSlots).where(eq(playerSlots.matchId, match.id))
  const updated = await tx.update(matches).set({
    revision,
    state: encodeState(state),
    deadlineAt,
    ...(ending && {
      status: 'finished' as const, winner: ending.winner, winKind: ending.kind, points: points[ending.kind], endReason: ending.reason, finishedAt: sql`now()`,
    }),
  }).where(and(eq(matches.id, match.id), eq(matches.revision, match.revision))).returning({ id: matches.id })
  if (updated.length !== 1) throw new Error('Maç sürümü kilit altındayken değişti')
  await recordGains(tx, match.id, gains)
  if (ending) await payOut(tx, match.id, revision)
  return { id: match.id, state, ending, revision, deadlineAt }
}

/** Maçı yalnız olaylardan yeniden kurar. Kayıtlı `state` ile aynı sonucu vermelidir. */
export async function replayMatch(database: Database | Transaction, id: string): Promise<Position & { readonly revision: number }> {
  const rows = await database.select({ revision: matchEvents.revision, payload: matchEvents.payload })
    .from(matchEvents).where(eq(matchEvents.matchId, id)).orderBy(asc(matchEvents.revision))
  let position = startPosition
  rows.forEach((row, index) => {
    const event = row.revision === index + 1 ? parseEvent(row.payload) : null
    const next = event && applyEvent(position, event)
    if (!next) throw new CorruptMatchError(`Olay ${index + 1} yeniden oynatılamadı`)
    position = next
  })
  return { ...position, revision: rows.length }
}
