import 'server-only'
import { and, desc, eq, or, sql } from 'drizzle-orm'
import { lobbyPolicy } from '@/lobby-policy'
import type { Place } from '@/play/match-view'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { playerSlots, rooms } from '@/server/db/schema'
import type { Digest } from '@/server/digest'
import { RequestError } from '@/server/http'
import { silent, type Change, type Notify } from '@/server/live/notify'
import { settleOverdue, startMatch } from '@/server/match/run'
import { clock } from '@/server/match/store'
import { closeWaits, lockPlayers, readPlace } from './place'
import { randomCode, randomSeats } from './random'

type Room = { readonly id: string; readonly ownerId: string }
/** Oyuncunun yeni yeri ve commit'ten sonra duyurulacaklar. */
type Moved = { readonly place: Place; readonly news: readonly Change[] }

const roomColumns = { id: rooms.id, ownerId: rooms.ownerId }
const isOpen = and(eq(rooms.status, 'active'), sql`${rooms.expiresAt} > ${clock}`)

/** Oyuncunun eski bekleyişini kapatıp yeni masasını açar. Oyuncu kilidi alınmış olmalıdır. */
async function reopen(tx: Transaction, ownerId: string, entry: { codeHash: string } | { guestId: string }, seconds: number): Promise<Moved> {
  const news = await closeWaits(tx, ownerId)
  const [room] = await tx.insert(rooms).values({ ownerId, ...entry, expiresAt: sql`clock_timestamp() + ${seconds} * interval '1 second'` }).returning({ id: rooms.id })
  await tx.insert(playerSlots).values({ userId: ownerId, roomId: room!.id })
  return { place: await readPlace(tx, ownerId), news }
}

/** Kod yalnız bu yanıtta görünür, veritabanında özeti durur. Yeni oda eskisini kapatır. Kuyruktaki veya maçtaki oyuncunun yeri korunur. */
export async function openRoom(database: Database, digest: Digest, userId: string, notify: Notify = silent): Promise<{ place: Place; code: string | null }> {
  await settleOverdue(database, userId, notify)
  const { news, ...opened } = await transact(database, async tx => {
    await lockPlayers(tx, userId)
    const place = await readPlace(tx, userId)
    if (place.kind === 'match' || place.kind === 'queue') return { place, code: null, news: [] }
    const code = randomCode()
    return { ...await reopen(tx, userId, { codeHash: digest('oda', code) }, lobbyPolicy.roomSeconds), code }
  })
  news.forEach(notify)
  return opened
}

/**
 * Açık masaya oturtur ve maçı başlatır. Açık istek olduğu için oyuncunun kendi bekleyişi kapanır. Masa tek kullanımlıktır,
 * maça alınan oyuncunun tekrar isteği aynı maçı döndürür. Duyuru yalnız maçı bu istek başlattıysa vardır.
 */
async function enter(tx: Transaction, userId: string, { id: roomId, ownerId }: Room): Promise<Moved> {
  await lockPlayers(tx, userId, ownerId)
  const place = await readPlace(tx, userId)
  const [room] = await tx.select({ status: rooms.status, matchId: rooms.matchId, open: sql<boolean>`${rooms.expiresAt} > ${clock}` }).from(rooms).where(eq(rooms.id, roomId))
  if (place.kind === 'match') {
    if (place.id === room!.matchId) return { place, news: [] }
    throw new RequestError(409, 'macVar')
  }
  if (room!.status === 'matched') throw new RequestError(409, 'davetDolu')
  if (room!.status !== 'active' || !room!.open) throw new RequestError(410, 'davetBitti')

  const closed = await closeWaits(tx, userId)
  const { id } = await startMatch(tx, randomSeats(userId, ownerId))
  await tx.update(rooms).set({ status: 'matched', matchId: id }).where(eq(rooms.id, roomId))
  return { place: { kind: 'match', id }, news: [...closed, { type: 'place', userId: ownerId }] }
}

/** Davet koduyla maça oturur. Ret nedeni yalnız kodu bilen oyuncuya görünür. */
export async function joinRoom(database: Database, digest: Digest, userId: string, code: string, notify: Notify = silent): Promise<Place> {
  await settleOverdue(database, userId, notify)
  const { place, news } = await transact(database, async tx => {
    const [found] = await tx.select(roomColumns).from(rooms)
      .where(eq(rooms.codeHash, digest('oda', code))).orderBy(desc(rooms.createdAt)).limit(1)
    if (!found) throw new RequestError(404, 'davetYok')
    if (found.ownerId === userId) throw new RequestError(409, 'davetSenin')
    return enter(tx, userId, found)
  })
  news.forEach(notify)
  return place
}

/**
 * Seçilen oyuncuyu maça çağırır, oyuncunun kendi bekleyişi kapanır. Karşı tarafın daveti zaten bekliyorsa o kabul edilir ve maç başlar.
 * Aynı kişiye yinelenen davet ilkini korur. `fresh` yalnız bu istek davet açtıysa doğrudur.
 */
export async function invitePlayer(database: Database, userId: string, guestId: string, notify: Notify = silent): Promise<{ place: Place; fresh: boolean }> {
  for (const id of [userId, guestId]) await settleOverdue(database, id, notify)
  const { place, news, fresh } = await transact(database, async tx => {
    await lockPlayers(tx, userId, guestId)
    const place = await readPlace(tx, userId)
    if (place.kind === 'match') throw new RequestError(409, 'macVar')
    if ((await readPlace(tx, guestId)).kind === 'match') throw new RequestError(409, 'oyuncuMacta')
    const between = or(and(eq(rooms.ownerId, userId), eq(rooms.guestId, guestId)), and(eq(rooms.ownerId, guestId), eq(rooms.guestId, userId)))
    const [open] = await tx.select(roomColumns).from(rooms).where(and(between, isOpen))
    if (open) return open.ownerId === userId ? { place, news: [], fresh: false } : { ...await enter(tx, userId, open), fresh: false }

    const moved = await reopen(tx, userId, { guestId }, lobbyPolicy.inviteSeconds)
    return { place: moved.place, news: [...moved.news, { type: 'friend', userId: guestId } as const], fresh: true }
  })
  news.forEach(notify)
  return { place, fresh }
}

/** Yalnız çağrılan oyuncunun görebildiği davet. */
async function findInvite(tx: Transaction, userId: string, id: string): Promise<Room> {
  const [found] = await tx.select(roomColumns).from(rooms).where(and(eq(rooms.id, id), eq(rooms.guestId, userId)))
  if (!found) throw new RequestError(410, 'davetBitti')
  return found
}

/** Daveti kabul eder. `ownerId` yalnız maçı bu istek başlattıysa gelir. */
export async function acceptInvite(database: Database, userId: string, id: string, notify: Notify = silent): Promise<{ place: Place; ownerId: string | null }> {
  await settleOverdue(database, userId, notify)
  const { place, news, ownerId } = await transact(database, async tx => {
    const found = await findInvite(tx, userId, id)
    return { ...await enter(tx, userId, found), ownerId: found.ownerId }
  })
  news.forEach(notify)
  return { place, ownerId: news.length > 0 ? ownerId : null }
}

/** Daveti reddeder, davet edenin bekleyişi biter. Çoktan kapanmış daveti reddetmek hata değildir. */
export async function declineInvite(database: Database, userId: string, id: string, notify: Notify = silent): Promise<void> {
  const ownerId = await transact(database, async tx => {
    const found = await findInvite(tx, userId, id)
    await lockPlayers(tx, userId, found.ownerId)
    if (await tx.$count(rooms, and(eq(rooms.id, id), eq(rooms.status, 'active'))) === 0) return null
    await closeWaits(tx, found.ownerId)
    return found.ownerId
  })
  if (ownerId) notify({ type: 'place', userId: ownerId })
}
