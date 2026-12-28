import 'server-only'
import { and, desc, eq, ne, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { MatchHistory } from '@/play/match-view'
import type { Database } from '@/server/db/client'
import { matches, matchPlayers, profiles } from '@/server/db/schema'

export const HISTORY_PAGE = 10

/**
 * Biten maçlar, yeniden eskiye. Sayfa sınırı son görülen maçın kendisidir: arada yeni maç bitse de satır yinelenmez,
 * aynı anda biten maçlar atlanmaz. Başkasının maçı sınır olarak verilirse sonuç boştur.
 */
export async function readHistory(database: Database, userId: string, after: string | null): Promise<MatchHistory> {
  const rival = alias(matchPlayers, 'rakip')
  const own = and(eq(matchPlayers.userId, userId), eq(matchPlayers.matchStatus, 'finished'))
  const limit = after === null ? undefined : sql`(${matches.finishedAt}, ${matches.id}) < (
    select son.finished_at, son.id from matches son join match_players oyuncu on oyuncu.match_id = son.id
    where son.id = ${after} and oyuncu.user_id = ${userId})`

  const rows = await database.select({
    id: matches.id, finishedAt: matches.finishedAt, winner: matches.winner, seat: matchPlayers.seat,
    kind: matches.winKind, points: matches.points, reason: matches.endReason, name: profiles.displayName, avatar: profiles.avatarId,
  }).from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .innerJoin(rival, and(eq(rival.matchId, matchPlayers.matchId), ne(rival.seat, matchPlayers.seat)))
    .innerJoin(profiles, eq(profiles.userId, rival.userId))
    .where(and(own, limit)).orderBy(desc(matches.finishedAt), desc(matches.id)).limit(HISTORY_PAGE + 1)

  const [totals] = await database.select({
    played: sql<number>`count(*)::int`, won: sql<number>`(count(*) filter (where ${matches.winner} = ${matchPlayers.seat}))::int`,
  }).from(matchPlayers).innerJoin(matches, eq(matches.id, matchPlayers.matchId)).where(own)

  const page = rows.slice(0, HISTORY_PAGE)
  return {
    played: totals!.played,
    won: totals!.won,
    // Biten maçın sonuç sütunları veritabanı kısıtıyla doludur.
    matches: page.map(({ id, finishedAt, winner, seat, kind, points, reason, name, avatar }) => ({
      id, finishedAt: finishedAt!.toISOString(), won: winner === seat, kind: kind!, points: points!, reason: reason!, rival: { name, avatar },
    })),
    next: rows.length > HISTORY_PAGE ? page.at(-1)!.id : null,
  }
}
