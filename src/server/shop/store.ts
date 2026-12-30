import 'server-only'
import { and, eq, gt, gte, sql } from 'drizzle-orm'
import { isSpecialAvatar } from '@/avatars'
import { emptyWallet, itemPrices, wearKindOf, type ItemId, type Purchase, type Ranking, type Wallet, type WearKind } from '@/shop'
import { playerColumns, setColumns } from '@/server/account/look'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { ownedItems, profiles, wallets } from '@/server/db/schema'
import { RequestError } from '@/server/http'

const RANKS = 20

export async function readWallet(database: Database, userId: string): Promise<Wallet> {
  const [row] = await database.select({
    points: wallets.points, gold: wallets.gold, doubles: wallets.doubles, doors: wallets.doors, hits: wallets.hits, borneOff: wallets.borneOff,
  }).from(wallets).where(eq(wallets.userId, userId))
  return row ?? emptyWallet
}

export async function readGold(database: Database | Transaction, userId: string): Promise<number> {
  const [row] = await database.select({ gold: wallets.gold }).from(wallets).where(eq(wallets.userId, userId))
  return row?.gold ?? 0
}

export async function readOwned(database: Database | Transaction, userId: string): Promise<readonly ItemId[]> {
  const rows = await database.select({ itemId: ownedItems.itemId }).from(ownedItems).where(eq(ownedItems.userId, userId))
  return rows.map(({ itemId }) => itemId)
}

/** Altını tek koşullu yazmayla düşer. Aynı anda gelen iki harcama bakiyeyi eksiye indiremez. Kalan altını döndürür. */
export async function spend(tx: Transaction, userId: string, price: number): Promise<number> {
  const [row] = await tx.update(wallets).set({ gold: sql`${wallets.gold} - ${price}` })
    .where(and(eq(wallets.userId, userId), gte(wallets.gold, price))).returning({ gold: wallets.gold })
  if (!row) throw new RequestError(409, 'altinYetmez')
  return row.gold
}

const lookColumns = { avatar: playerColumns.avatar, frame: playerColumns.frame, effect: playerColumns.effect, ...setColumns }
const wornIn = { frame: 'frameId', effect: 'effectId', checkers: 'checkersId', dice: 'diceId', board: 'boardId' } as const satisfies Record<WearKind, keyof typeof profiles.$inferSelect>

/** Ürünü alır ve takar. Zaten alınmış ürünün altını düşmez, yalnız takılır. Yinelenen istek bu yüzden zararsızdır. */
export async function takeItem(database: Database, userId: string, item: ItemId): Promise<Purchase> {
  return transact(database, async tx => {
    const price = itemPrices[item]
    const bought = await tx.insert(ownedItems).values({ userId, itemId: item, price }).onConflictDoNothing().returning({ itemId: ownedItems.itemId })
    const gold = bought.length > 0 ? await spend(tx, userId, price) : await readGold(tx, userId)
    const kind = wearKindOf(item)
    const change = isSpecialAvatar(item) ? { avatarId: item } : kind && { [wornIn[kind]]: item }
    if (!change) throw new Error(`Takılacak yeri olmayan ürün: ${item}`)
    const [look] = await tx.update(profiles).set(change).where(eq(profiles.userId, userId)).returning(lookColumns)
    if (!look) throw new RequestError(403, 'profilEksik')
    return { look, gold }
  })
}

/** Alınmış ürünü yerine takar, null o yeri boşaltır. Alınmamış ürünü veritabanı da reddeder. */
export async function wear(database: Database, userId: string, kind: WearKind, item: ItemId | null): Promise<Purchase> {
  if (item && !(await readOwned(database, userId)).includes(item)) throw new RequestError(403, 'urunSeninDegil')
  const [look] = await database.update(profiles).set({ [wornIn[kind]]: item }).where(eq(profiles.userId, userId)).returning(lookColumns)
  if (!look) throw new RequestError(403, 'profilEksik')
  return { look, gold: await readGold(database, userId) }
}

/** Puanı olan oyuncuların ilk yirmisi ve oyuncunun kendi yeri. Eşit puan aynı sırayı paylaşır. */
export async function readRanking(database: Database, userId: string): Promise<Ranking> {
  const rows = await database.select({
    userId: wallets.userId, rank: sql<number>`(rank() over (order by ${wallets.points} desc nulls last))::int`, points: wallets.points, ...playerColumns,
  }).from(wallets).innerJoin(profiles, eq(profiles.userId, wallets.userId))
    .where(gt(wallets.points, 0)).orderBy(sql`${wallets.points} desc nulls last`, wallets.userId).limit(RANKS)
  const top = rows.map(({ userId: id, ...row }) => ({ ...row, own: id === userId }))
  if (top.some(({ own }) => own)) return { top, own: null }

  const [mine] = await database.select({ points: wallets.points, ...playerColumns })
    .from(wallets).innerJoin(profiles, eq(profiles.userId, wallets.userId)).where(and(eq(wallets.userId, userId), gt(wallets.points, 0)))
  if (!mine) return { top, own: null }
  return { top, own: { ...mine, rank: await database.$count(wallets, gt(wallets.points, mine.points)) + 1, own: true } }
}
