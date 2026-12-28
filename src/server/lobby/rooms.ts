import 'server-only'
import { desc, eq, sql } from 'drizzle-orm'
import { lobbyPolicy } from '@/lobby-policy'
import type { Place } from '@/play/match-view'
import { transact, type Database } from '@/server/db/client'
import { playerSlots, rooms } from '@/server/db/schema'
import type { Digest } from '@/server/digest'
import { RequestError } from '@/server/http'
import { silent, type Notify } from '@/server/live/notify'
import { settleOverdue, startMatch } from '@/server/match/run'
import { clock } from '@/server/match/store'
import { closeWaits, lockPlayers, readPlace } from './place'
import { randomCode, randomSeats } from './random'

/** Kod yalnız bu yanıtta görünür, veritabanında özeti durur. Yeni oda eskisini kapatır. Kuyruktaki veya maçtaki oyuncunun yeri korunur. */
export async function openRoom(database: Database, digest: Digest, userId: string, notify: Notify = silent): Promise<{ place: Place; code: string | null }> {
  await settleOverdue(database, userId, notify)
  return transact(database, async tx => {
    await lockPlayers(tx, userId)
    const place = await readPlace(tx, userId)
    if (place.kind === 'match' || place.kind === 'queue') return { place, code: null }
    await closeWaits(tx, userId)
    const code = randomCode()
    const [room] = await tx.insert(rooms).values({
      ownerId: userId, codeHash: digest('oda', code), expiresAt: sql`clock_timestamp() + ${lobbyPolicy.roomSeconds} * interval '1 second'`,
    }).returning({ id: rooms.id })
    await tx.insert(playerSlots).values({ userId, roomId: room!.id })
    return { place: await readPlace(tx, userId), code }
  })
}

/**
 * Davetle maça oturur. Açık istek olduğu için oyuncunun kendi bekleyişi kapanır. Kod tek kullanımlıktır,
 * maça alınan oyuncunun tekrar isteği aynı maçı döndürür. Ret nedeni yalnız kodu bilen oyuncuya görünür.
 */
export async function joinRoom(database: Database, digest: Digest, userId: string, code: string, notify: Notify = silent): Promise<Place> {
  await settleOverdue(database, userId, notify)
  const { place, ownerId } = await transact(database, async tx => {
    const [found] = await tx.select({ id: rooms.id, ownerId: rooms.ownerId }).from(rooms)
      .where(eq(rooms.codeHash, digest('oda', code))).orderBy(desc(rooms.createdAt)).limit(1)
    if (!found) throw new RequestError(404, 'davetYok')
    if (found.ownerId === userId) throw new RequestError(409, 'davetSenin')

    await lockPlayers(tx, userId, found.ownerId)
    const place = await readPlace(tx, userId)
    const [room] = await tx.select({ status: rooms.status, matchId: rooms.matchId, open: sql<boolean>`${rooms.expiresAt} > ${clock}` }).from(rooms).where(eq(rooms.id, found.id))
    if (place.kind === 'match') {
      if (place.id === room!.matchId) return { place, ownerId: null }
      throw new RequestError(409, 'macVar')
    }
    if (room!.status === 'matched') throw new RequestError(409, 'davetDolu')
    if (room!.status !== 'active' || !room!.open) throw new RequestError(410, 'davetBitti')

    await closeWaits(tx, userId)
    const { id } = await startMatch(tx, randomSeats(userId, found.ownerId))
    await tx.update(rooms).set({ status: 'matched', matchId: id }).where(eq(rooms.id, found.id))
    return { place: { kind: 'match', id } as const, ownerId: found.ownerId }
  })
  if (ownerId) notify({ type: 'place', userId: ownerId })
  return place
}
