import 'server-only'
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { colors, encodeState, parseState, type Color, type WinKind } from '@/game'
import type { Database, Transaction } from '@/server/db/client'
import { matchEvents, matches, matchPlayers, playerSlots } from '@/server/db/schema'
import { applyEvent, parseEvent, startPosition, type MatchEvent, type Position } from './events'

const points = { normal: 1, mars: 2, katmerli: 3 } as const satisfies Record<WinKind, number>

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

/** Maç satırını işlem bitene kadar kilitler. Aynı maça yazan her yol önce buradan geçer. */
export async function lockMatch(tx: Transaction, id: string): Promise<StoredMatch | null> {
  const [row] = await tx.select().from(matches).where(eq(matches.id, id)).for('update')
  if (!row) return null
  const state = parseState(row.state)
  if (!state) throw new CorruptMatchError('Maç durumu okunamadı')
  const { winner, winKind, endReason, revision, deadlineAt } = row
  const ending = winner && winKind && endReason ? { winner, kind: winKind, reason: endReason } : null
  return { id, state, ending, revision, deadlineAt }
}

/**
 * Kilitli maça olayları işler. Olaylar, yeni durum, sürüm, sonuç ve biten maçın yer kayıtları tek işlemde yazılır.
 * `deadlineAt` sıradaki turun son anıdır, maç biterse veya açılış sürerse kullanılmaz.
 */
export async function recordEvents(tx: Transaction, match: StoredMatch, events: readonly MatchEvent[], deadlineAt: Date): Promise<StoredMatch> {
  let position: Position = match
  for (const event of events) {
    const next = applyEvent(position, event)
    if (!next) throw new CorruptMatchError('Olay maçın durumuna uymuyor')
    position = next
  }
  const { state, ending } = position
  const revision = match.revision + events.length
  const deadline = ending || state.phase === 'opening' ? null : deadlineAt

  await tx.insert(matchEvents).values(events.map((payload, index) => ({ matchId: match.id, revision: match.revision + index + 1, payload })))
  // Yer kaydı yalnız aktif maça bağlanabildiği için maç kapanmadan önce bırakılır.
  if (ending) await tx.delete(playerSlots).where(eq(playerSlots.matchId, match.id))
  const updated = await tx.update(matches).set({
    revision,
    state: encodeState(state),
    deadlineAt: deadline,
    ...(ending && {
      status: 'finished' as const, winner: ending.winner, winKind: ending.kind, points: points[ending.kind], endReason: ending.reason, finishedAt: sql`now()`,
    }),
  }).where(and(eq(matches.id, match.id), eq(matches.revision, match.revision))).returning({ id: matches.id })
  if (updated.length !== 1) throw new Error('Maç sürümü kilit altındayken değişti')
  return { id: match.id, state, ending, revision, deadlineAt: deadline }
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
