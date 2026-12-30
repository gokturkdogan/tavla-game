import 'server-only'
import { randomInt } from 'node:crypto'
import { desc, eq, sql } from 'drizzle-orm'
import { dailyGifts, dailyOf, dailyPools, dayOf, poolGold, stepOf, streakToday, type Claim, type Daily, type Opened, type Pool } from '@/daily'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { dailyClaims, ownedItems, wallets } from '@/server/db/schema'
import { readGold, readOwned } from '@/server/shop/store'
import { itemPrices, type ItemId } from '@/shop'

async function readLast(database: Database | Transaction, userId: string): Promise<Claim | null> {
  const [row] = await database.select({ day: dailyClaims.day, streak: dailyClaims.streak, gold: dailyClaims.gold, item: dailyClaims.itemId })
    .from(dailyClaims).where(eq(dailyClaims.userId, userId)).orderBy(desc(dailyClaims.day)).limit(1)
  return row ?? null
}

export const readDaily = async (database: Database, userId: string, now = new Date()): Promise<Daily> => dailyOf(await readLast(database, userId), dayOf(now))

/** Oyuncuda olmayan bir ürünü kurayla verir. Aynı anda satın alınan ürün atlanır, havuz bittiyse null döner. */
async function draw(tx: Transaction, userId: string, pool: Pool): Promise<ItemId | null> {
  const owned = await readOwned(tx, userId)
  const left = dailyPools[pool].filter(id => !owned.includes(id))
  while (left.length > 0) {
    const [item] = left.splice(randomInt(left.length), 1)
    const added = await tx.insert(ownedItems).values({ userId, itemId: item!, price: itemPrices[item!] }).onConflictDoNothing().returning({ itemId: ownedItems.itemId })
    if (added.length > 0) return item!
  }
  return null
}

/** Bugünün sandığını açar. Bugün açılmışsa aynı hediyeyi döndürür, yinelenen ve eşzamanlı istek bu yüzden zararsızdır. */
export function openChest(database: Database, userId: string, now = new Date()): Promise<Opened> {
  return transact(database, async tx => {
    // Aynı oyuncunun istekleri sıraya girer. Gün başına tek satırı birincil anahtar da korur.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('sedef-gunluk'), hashtext(${userId}))`)
    const day = dayOf(now)
    const before = dailyOf(await readLast(tx, userId), day)
    if (before.gift) return { daily: before, gold: await readGold(tx, userId) }

    const streak = streakToday(before)
    const { gold: base, pool } = dailyGifts[stepOf(streak)]!
    const item = pool && await draw(tx, userId, pool)
    const gold = base + (pool && !item ? poolGold[pool] : 0)
    await tx.insert(dailyClaims).values({ userId, day, streak, gold, itemId: item })
    const [wallet] = await tx.insert(wallets).values({ userId, gold })
      .onConflictDoUpdate({ target: wallets.userId, set: { gold: sql`${wallets.gold} + ${gold}` } }).returning({ gold: wallets.gold })
    return { daily: { day, streak, gift: { gold, item } }, gold: wallet!.gold }
  })
}
