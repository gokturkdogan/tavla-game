import 'server-only'
import { and, desc, eq, ne, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Color } from '@/game'
import { RECENT_MATCHES, type MatchHistory, type Standing, type Standings } from '@/play/match-view'
import { MIN_EVENTS } from '@/play/rewards'
import { playerColumns } from '@/server/account/look'
import type { Database } from '@/server/db/client'
import { matches, matchPlayers, matchScores, profiles, wallets } from '@/server/db/schema'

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
    kind: matches.winKind, points: matches.points, reason: matches.endReason, revision: matches.revision,
    earnedPoints: matchScores.points, earnedGold: matchScores.gold, rival: playerColumns,
  }).from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .innerJoin(rival, and(eq(rival.matchId, matchPlayers.matchId), ne(rival.seat, matchPlayers.seat)))
    .innerJoin(profiles, eq(profiles.userId, rival.userId))
    .leftJoin(matchScores, and(eq(matchScores.matchId, matchPlayers.matchId), eq(matchScores.seat, matchPlayers.seat)))
    .where(and(own, limit)).orderBy(desc(matches.finishedAt), desc(matches.id)).limit(HISTORY_PAGE + 1)

  const [totals] = await database.select({
    played: sql<number>`count(*)::int`, won: sql<number>`(count(*) filter (where ${matches.winner} = ${matchPlayers.seat}))::int`,
  }).from(matchPlayers).innerJoin(matches, eq(matches.id, matchPlayers.matchId)).where(own)

  const page = rows.slice(0, HISTORY_PAGE)
  return {
    played: totals!.played,
    won: totals!.won,
    // Biten maçın sonuç sütunları veritabanı kısıtıyla doludur.
    matches: page.map(({ id, finishedAt, winner, seat, kind, points, reason, revision, earnedPoints, earnedGold, rival }) => ({
      id, finishedAt: finishedAt!.toISOString(), seat, won: winner === seat, kind: kind!, points: points!, reason: reason!, rival,
      earned: earnedPoints === null || revision <= MIN_EVENTS ? null : { points: earnedPoints, gold: earnedGold ?? 0 },
    })),
    next: rows.length > HISTORY_PAGE ? page.at(-1)!.id : null,
  }
}

/**
 * Masadaki iki oyuncunun karnesi, tek sorguda. Yalnız biten maçlar sayılır. Kullanıcı katılımcı değilse veya maç yoksa null.
 */
export async function readStandings(database: Database, matchId: string, userId: string): Promise<Standings | null> {
  const past = alias(matchPlayers, 'gecmis')
  const won = sql`${matches.winner} = ${past.seat}`
  const record = database.select({
    played: sql<number>`count(*)::int`.as('oynanan'),
    won: sql<number>`(count(*) filter (where ${won}))::int`.as('kazanilan'),
    recent: sql<readonly boolean[]>`coalesce(to_json((array_agg(${won} order by ${matches.finishedAt} desc, ${matches.id} desc))[1:${sql.raw(String(RECENT_MATCHES))}]), '[]')`.as('sonuncular'),
  }).from(past).innerJoin(matches, eq(matches.id, past.matchId))
    .where(and(eq(past.userId, matchPlayers.userId), eq(past.matchStatus, 'finished'))).as('karne')
  // Sıra, sıralama listesindeki gibi hesaplanır: eşit puan aynı sırayı paylaşır, puanı olmayanın sırası yoktur.
  const rank = sql<number | null>`case when ${wallets.points} > 0 then (select count(*)::int + 1 from ${wallets} onde where onde.points > ${wallets.points}) end`
  const rows = await database.select({ userId: matchPlayers.userId, seat: matchPlayers.seat, points: sql<number>`coalesce(${wallets.points}, 0)`, rank, played: record.played, won: record.won, recent: record.recent })
    .from(matchPlayers).leftJoin(wallets, eq(wallets.userId, matchPlayers.userId)).innerJoinLateral(record, sql`true`)
    .where(eq(matchPlayers.matchId, matchId))
  if (!rows.some(row => row.userId === userId)) return null
  const of = (color: Color): Standing => {
    const { points, rank, played, won, recent } = rows.find(({ seat }) => seat === color)!
    return { points, rank, played, won, recent }
  }
  return { A: of('A'), B: of('B') }
}
