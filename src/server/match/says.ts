import 'server-only'
import { and, eq, lte, sql } from 'drizzle-orm'
import type { Say } from '@/play/match-view'
import { isSayId, SAY_GAP_MS, type SayId } from '@/says'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import type { Database } from '@/server/db/client'
import { matchPlayers, matchSays } from '@/server/db/schema'
import { readFields, reply, RequestError, requireSameOrigin } from '@/server/http'
import { silent, type Notify } from '@/server/live/notify'
import { UUID } from './command'
import { readSays } from './view'

/** Bekleme süresi dakikada en çok 12 söz bırakır, pay erken gelen denemeler içindir. */
const sayLimit = { name: 'soz', max: 40, seconds: 60 } as const satisfies Limit

/** Süreyi yazan ve ölçen aynı saattir. */
const now = sql`clock_timestamp()`
const gap = sql.raw(`interval '${SAY_GAP_MS} milliseconds'`)

/**
 * Sözü koltuğun tek satırına yazar. Bekleme süresi aynı yazmanın koşuludur: aynı anda gelen iki sözden yalnız biri geçer.
 * Maçı kilitlemez, hamleyi bekletmez. Biten maçta da konuşulur, oyuncular oyun sonunda vedalaşır.
 * Maç yoksa veya kullanıcı katılımcı değilse null döner.
 */
export async function speak(database: Database, matchId: string, userId: string, sayId: SayId, notify: Notify = silent): Promise<readonly Say[] | null> {
  const [own] = await database.select({ seat: matchPlayers.seat }).from(matchPlayers).where(and(eq(matchPlayers.matchId, matchId), eq(matchPlayers.userId, userId)))
  if (!own) return null
  const said = await database.insert(matchSays).values({ matchId, seat: own.seat, sayId, saidAt: now }).onConflictDoUpdate({
    target: [matchSays.matchId, matchSays.seat],
    set: { sayId, no: sql`${matchSays.no} + 1`, saidAt: now },
    setWhere: lte(matchSays.saidAt, sql`${now} - ${gap}`),
  }).returning({ no: matchSays.no })
  if (said.length === 0) {
    const [last] = await database.select({ wait: sql<string>`extract(epoch from ${matchSays.saidAt} + ${gap} - ${now})` })
      .from(matchSays).where(and(eq(matchSays.matchId, matchId), eq(matchSays.seat, own.seat)))
    throw new RequestError(429, 'sozErken', Math.max(1, Math.ceil(Number(last?.wait ?? 1))))
  }
  notify({ type: 'say', id: matchId })
  return readSays(database, matchId)
}

/** `POST /api/matches/{id}/says`. Yalnız hazır söz ve ifadeler gider, serbest metin kabul edilmez. */
export async function postSay(services: Services, request: Request, matchId: string): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(sayLimit, userId)
  const { say } = await readFields(request, ['say'])
  if (!isSayId(say)) throw new RequestError(400, 'beklenmeyen')
  const says = UUID.test(matchId) ? await speak(services.database, matchId.toLowerCase(), userId, say, services.notify) : null
  if (!says) throw new RequestError(404, 'macYok')
  return reply({ says })
}
