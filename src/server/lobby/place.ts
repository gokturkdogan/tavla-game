import 'server-only'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { Place } from '@/play/match-view'
import type { Database, Transaction } from '@/server/db/client'
import { playerSlots, profiles, queueEntries, rooms } from '@/server/db/schema'
import { clock } from '@/server/match/store'

/**
 * Oyuncunun yerini değiştiren her işlem önce buradan geçer, böylece iptal, eşleşme, davet ve rövanş sıraya girer.
 * Satırlar her zaman kimlik sırasıyla kilitlenir, iki oyuncuyu kapsayan işlemler birbirini kilitleyemez.
 */
export async function lockPlayers(tx: Transaction, ...userIds: readonly string[]): Promise<void> {
  await tx.select({ id: profiles.userId }).from(profiles).where(inArray(profiles.userId, [...userIds])).orderBy(profiles.userId).for('update')
}

/** Kuyruk, oda veya aktif maç. Süresi geçmiş bekleyiş yok sayılır, hiçbir şey yazılmaz. */
export async function readPlace(database: Database | Transaction, userId: string): Promise<Place> {
  const [row] = await database.select({
    now: clock, matchId: playerSlots.matchId, queuedAt: queueEntries.queuedAt, queueEnd: queueEntries.expiresAt, roomId: rooms.id, roomEnd: rooms.expiresAt,
  }).from(playerSlots)
    .leftJoin(queueEntries, eq(queueEntries.id, playerSlots.queueEntryId))
    .leftJoin(rooms, eq(rooms.id, playerSlots.roomId))
    .where(eq(playerSlots.userId, userId))
  if (!row) return { kind: 'idle' }
  if (row.matchId) return { kind: 'match', id: row.matchId }
  const now = row.now.getTime()
  const remainingMs = (row.queueEnd ?? row.roomEnd)!.getTime() - now
  if (remainingMs <= 0) return { kind: 'idle' }
  return row.queuedAt ? { kind: 'queue', waitedMs: Math.max(0, now - row.queuedAt.getTime()), remainingMs } : { kind: 'room', id: row.roomId!, remainingMs }
}

/** Oyuncunun açık veya süresi geçmiş bekleyişini kapatır. Oyuncu kilidi alınmış olmalıdır. Aktif maça dokunmaz. */
export async function closeWaits(tx: Transaction, userId: string): Promise<void> {
  // Yer kaydı yalnız aktif bekleyişe bağlanabildiği için önce o silinir.
  await tx.delete(playerSlots).where(and(eq(playerSlots.userId, userId), isNull(playerSlots.matchId)))
  await tx.update(queueEntries).set({ status: 'closed' }).where(and(eq(queueEntries.userId, userId), eq(queueEntries.status, 'active')))
  await tx.update(rooms).set({ status: 'closed' }).where(and(eq(rooms.ownerId, userId), eq(rooms.status, 'active')))
}
