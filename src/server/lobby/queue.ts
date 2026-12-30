import 'server-only'
import { and, asc, eq, gt, inArray, ne, sql } from 'drizzle-orm'
import { lobbyPolicy } from '@/lobby-policy'
import type { Place } from '@/play/match-view'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { playerSlots, queueEntries } from '@/server/db/schema'
import { RequestError } from '@/server/http'
import { silent, type Notify } from '@/server/live/notify'
import { settleOverdue, startMatch } from '@/server/match/run'
import { clock } from '@/server/match/store'
import { closeWaits, lockPlayers, readPlace } from './place'
import { randomSeats } from './random'

const waiting = and(eq(queueEntries.status, 'active'), gt(queueEntries.expiresAt, clock))
const freshEnd = sql`clock_timestamp() + ${lobbyPolicy.queueSeconds} * interval '1 second'`

/**
 * Eşleşme havuzunun tek sırası. Bekleyen arama ile kuyruğa yazma arasına başka bir arama giremez, bu yüzden
 * boş kuyruğa aynı anda gelen iki kişiden ikincisi birinciyi görür. İşlem bitince kendiliğinden bırakılır.
 */
const lockPool = (tx: Transaction) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('sedef-eslesme'))`)

/** En uzun süredir bekleyen başka oyuncuyla maç açar, kimse yoksa oyuncuyu kuyruğa yazar. Zaten beklenen veya oynanan yer korunur. */
export async function joinQueue(database: Database, userId: string, notify: Notify = silent): Promise<Place> {
  await settleOverdue(database, userId, notify)
  for (let attempt = 0; attempt < 5; attempt++) {
    const joined = await transact(database, tx => tryJoin(tx, userId))
    if (!joined) continue
    if (joined.rivalId) notify({ type: 'place', userId: joined.rivalId })
    return joined.place
  }
  throw new RequestError(503, 'beklenmeyen')
}

/** Seçilen rakip kilit alınana kadar ayrıldıysa null döner. İşlem baştan başlar, kilit sırası bozulmaz. */
async function tryJoin(tx: Transaction, userId: string): Promise<{ place: Place; rivalId?: string } | null> {
  await lockPool(tx)
  const [rival] = await tx.select({ id: queueEntries.id, userId: queueEntries.userId }).from(queueEntries)
    .where(and(waiting, ne(queueEntries.userId, userId))).orderBy(asc(queueEntries.queuedAt), asc(queueEntries.id)).limit(1)
  await lockPlayers(tx, userId, ...(rival ? [rival.userId] : []))
  const place = await readPlace(tx, userId)
  if (place.kind === 'match' || place.kind === 'room') return { place }

  if (!rival) {
    if (place.kind === 'queue') return { place }
    await closeWaits(tx, userId)
    const [entry] = await tx.insert(queueEntries).values({ userId, expiresAt: freshEnd }).returning({ id: queueEntries.id })
    await tx.insert(playerSlots).values({ userId, queueEntryId: entry!.id })
    return { place: await readPlace(tx, userId) }
  }
  if (await tx.$count(queueEntries, and(eq(queueEntries.id, rival.id), waiting)) === 0) return null
  const { id } = await startMatch(tx, randomSeats(userId, rival.userId))
  await tx.update(queueEntries).set({ status: 'matched', matchId: id })
    .where(and(inArray(queueEntries.userId, [userId, rival.userId]), eq(queueEntries.status, 'active')))
  return { place: { kind: 'match', id }, rivalId: rival.userId }
}

/** Görünür ekran bekleyişini uzatır. Süresi geçmiş kayıt dirilmez, o arada gelen oyuncu onu atlamış olabilir. */
export async function refreshQueue(database: Database, userId: string): Promise<Place> {
  await database.update(queueEntries).set({ expiresAt: freshEnd }).where(and(eq(queueEntries.userId, userId), waiting))
  return readPlace(database, userId)
}

/** Kuyruktan veya odadan çıkar. Eşleşme önce davrandıysa iptal edilmez, dönen yer maçtır. */
export async function leaveWait(database: Database, userId: string, notify: Notify = silent): Promise<Place> {
  const { place, news } = await transact(database, async tx => {
    await lockPlayers(tx, userId)
    const news = await closeWaits(tx, userId)
    return { place: await readPlace(tx, userId), news }
  })
  news.forEach(notify)
  return place
}
