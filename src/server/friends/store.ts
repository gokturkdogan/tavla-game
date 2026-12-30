import 'server-only'
import { and, desc, eq, gt, isNotNull, isNull, or, sql } from 'drizzle-orm'
import type { Alert, Bond, Friend, FriendBook, Invite } from '@/friends'
import { cleanName, nameError, nameKey } from '@/profile-name'
import { playerColumns } from '@/server/account/look'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { friendships, profiles, rooms, wallets } from '@/server/db/schema'
import { RequestError } from '@/server/http'
import { lockPlayers } from '@/server/lobby/place'
import { clock } from '@/server/match/store'

const { senderId, receiverId, acceptedAt, seenAt } = friendships

/** Kabul haberi bu kadar gün panelde kalır, panel en çok bu kadar satır gösterir. */
const NEWS_DAYS = 30
const MAX_ALERTS = 50
/** Sıralamadaki oyuncuyu herkes çağırabilir, panel davetle dolmaz. */
const MAX_INVITES = 5

/** Adıyla aranan oyuncu. Ad benzersizdir ve herkese görünür, kullanıcı kimliği istemciden alınmaz. */
export async function findPlayer(database: Database, value: string): Promise<string> {
  const name = cleanName(value)
  const [row] = nameError(name) ? [] : await database.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.nameKey, nameKey(name)))
  if (!row) throw new RequestError(404, 'oyuncuYok')
  return row.userId
}

/** İsteğin veya davetin hedefi, oyuncunun kendisi olamaz. */
export async function findOther(database: Database, value: string, userId: string): Promise<string> {
  const otherId = await findPlayer(database, value)
  if (otherId === userId) throw new RequestError(400, 'kendinOlmaz')
  return otherId
}

export async function readBond(database: Database | Transaction, userId: string, otherId: string): Promise<Bond> {
  const [row] = await database.select({ senderId, acceptedAt }).from(friendships).where(or(
    and(eq(senderId, userId), eq(receiverId, otherId)),
    and(eq(senderId, otherId), eq(receiverId, userId)),
  ))
  if (!row) return 'none'
  return row.acceptedAt ? 'friends' : row.senderId === userId ? 'sent' : 'received'
}

/** Listeler tek sorgudan ayrılır, zilin satırları ayrıca okunur. */
export async function readBook(database: Database, userId: string): Promise<FriendBook> {
  const [rows, alerts] = await Promise.all([readFriendships(database, userId), readAlerts(database, userId)])
  const pick = (wanted: (row: (typeof rows)[number]) => boolean): Friend[] =>
    rows.filter(wanted).map(({ id, name, avatar, frame, effect, points }) => ({ id, name, avatar, frame, effect, points }))
  return {
    friends: pick(row => row.acceptedAt !== null).sort((a, b) => b.points - a.points),
    received: pick(row => row.acceptedAt === null && row.senderId !== userId),
    sent: pick(row => row.acceptedAt === null && row.senderId === userId),
    alerts,
  }
}

function readFriendships(database: Database, userId: string) {
  return database.select({
    id: friendships.id, senderId, acceptedAt, ...playerColumns, points: sql<number>`coalesce(${wallets.points}, 0)`,
  }).from(friendships)
    .innerJoin(profiles, sql`${profiles.userId} = case when ${senderId} = ${userId} then ${receiverId} else ${senderId} end`)
    .leftJoin(wallets, eq(wallets.userId, profiles.userId))
    .where(or(eq(senderId, userId), eq(receiverId, userId)))
    .orderBy(desc(friendships.createdAt), desc(friendships.id))
}

/** Oyuncuyu bekleyen maç davetleri. */
async function readInvites(database: Database, userId: string): Promise<Invite[]> {
  const rows = await database.select({ id: rooms.id, createdAt: rooms.createdAt, expiresAt: rooms.expiresAt, now: clock, player: playerColumns }).from(rooms)
    .innerJoin(profiles, eq(profiles.userId, rooms.ownerId))
    .where(and(eq(rooms.guestId, userId), eq(rooms.status, 'active'), gt(rooms.expiresAt, clock)))
    .orderBy(desc(rooms.createdAt), desc(rooms.id)).limit(MAX_INVITES)
  return rows.map(({ id, createdAt, expiresAt, now, player }) => ({
    ...player, id, kind: 'invite', at: createdAt.toISOString(), fresh: true, remainingMs: expiresAt.getTime() - now.getTime(),
  }))
}

/** Zilin satırları: maç davetleri, gelen istekler ve oyuncunun isteklerine son günlerde gelen kabuller. */
export async function readAlerts(database: Database, userId: string): Promise<Alert[]> {
  const [invites, news] = await Promise.all([readInvites(database, userId), readFriendAlerts(database, userId)])
  return [...invites, ...news]
}

async function readFriendAlerts(database: Database, userId: string): Promise<Alert[]> {
  const rows = await database.select({ id: friendships.id, acceptedAt, seenAt, createdAt: friendships.createdAt, ...playerColumns }).from(friendships)
    .innerJoin(profiles, sql`${profiles.userId} = case when ${senderId} = ${userId} then ${receiverId} else ${senderId} end`)
    .where(or(
      and(eq(receiverId, userId), isNull(acceptedAt)),
      and(eq(senderId, userId), sql`${acceptedAt} > now() - make_interval(days => ${NEWS_DAYS})`),
    ))
    .orderBy(sql`${acceptedAt} is not null`, desc(sql`coalesce(${acceptedAt}, ${friendships.createdAt})`), desc(friendships.id)).limit(MAX_ALERTS)
  return rows.map(({ id, acceptedAt: accepted, seenAt: seen, createdAt, name, avatar, frame, effect }) => ({
    id, name, avatar, frame, effect, kind: accepted ? 'accepted' : 'request', at: (accepted ?? createdAt).toISOString(), fresh: !accepted || !seen,
  }))
}

/** Kabul haberlerini görüldü sayar. Yanıt bekleyen istekler sayılmaya devam eder. */
export async function markAlertsSeen(database: Database, userId: string): Promise<void> {
  await database.update(friendships).set({ seenAt: sql`now()` }).where(and(eq(senderId, userId), isNotNull(acceptedAt), isNull(seenAt)))
}

/**
 * İstek gönderir. Karşı tarafın isteği bekliyorsa onu kabul eder. Yinelenen istek aynı yanıtı alır, `changed` yalnız ilkinde doğrudur.
 * İki oyuncu da kilitlenir: aynı anda birbirine istek atanlar arkadaş olur.
 */
export async function befriend(database: Database, userId: string, otherId: string): Promise<{ bond: 'sent' | 'friends'; changed: boolean }> {
  return transact(database, async tx => {
    await lockPlayers(tx, userId, otherId)
    const bond = await readBond(tx, userId, otherId)
    if (bond === 'sent' || bond === 'friends') return { bond, changed: false }
    if (bond === 'none') {
      await tx.insert(friendships).values({ senderId: userId, receiverId: otherId })
      return { bond: 'sent', changed: true }
    }
    await tx.update(friendships).set({ acceptedAt: sql`now()` }).where(and(eq(senderId, otherId), eq(receiverId, userId)))
    return { bond: 'friends', changed: true }
  })
}

/** Yalnız isteğin alıcısı kabul eder. Yinelenen kabul ilk zamanı korur. İsteği göndereni döndürür. */
export async function acceptRequest(database: Database, userId: string, id: string): Promise<string> {
  const [row] = await database.update(friendships).set({ acceptedAt: sql`coalesce(${acceptedAt}, now())` })
    .where(and(eq(friendships.id, id), eq(receiverId, userId))).returning({ senderId })
  if (!row) throw new RequestError(404, 'istekBitti')
  return row.senderId
}

/** Reddeder, geri çeker veya arkadaşlığı bitirir. İki taraf da yapabilir. Zaten silindiyse null döner, bu hata değildir. */
export async function removeBond(database: Database, userId: string, id: string): Promise<string | null> {
  const [row] = await database.delete(friendships)
    .where(and(eq(friendships.id, id), or(eq(senderId, userId), eq(receiverId, userId)))).returning({ senderId, receiverId })
  return row ? (row.senderId === userId ? row.receiverId : row.senderId) : null
}
