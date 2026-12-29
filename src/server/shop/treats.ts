import 'server-only'
import { and, eq } from 'drizzle-orm'
import { treatPrices, TREATS_PER_PLAYER, type TreatId } from '@/shop'
import type { Serving } from '@/play/match-view'
import { transact, type Database } from '@/server/db/client'
import { matchTreats } from '@/server/db/schema'
import { RequestError } from '@/server/http'
import { silent, type Notify } from '@/server/live/notify'
import { lockMatch } from '@/server/match/store'
import { readSeating, readTreats } from '@/server/match/view'
import { readGold, spend } from './store'

/**
 * İkramı maçın masasına koyar. Maç kilitlenir: aynı anda biten maça ikram konmaz, iki istek aynı yeri alamaz.
 * Aynı `commandId` ikinci kez altın almaz. Maç yoksa veya kullanıcı katılımcı değilse null döner.
 */
export async function serveTreat(database: Database, matchId: string, userId: string, commandId: string, item: TreatId, notify: Notify = silent): Promise<Serving | null> {
  let served = false
  const result = await transact(database, async (tx): Promise<Serving | null> => {
    const seating = await readSeating(tx, matchId, userId)
    const match = seating && await lockMatch(tx, matchId)
    if (!match) return null
    const own = await tx.select({ commandId: matchTreats.commandId }).from(matchTreats)
      .where(and(eq(matchTreats.matchId, matchId), eq(matchTreats.seat, seating.seat)))
    if (own.some(row => row.commandId === commandId.toLowerCase())) return { treats: await readTreats(tx, matchId), gold: await readGold(tx, userId) }
    if (match.ending) throw new RequestError(409, 'macBitti')
    if (own.length >= TREATS_PER_PLAYER) throw new RequestError(409, 'ikramDolu')
    const price = treatPrices[item]
    const gold = await spend(tx, userId, price)
    // Hiçbir ikram kaldırılmadığı için sayı boş olan ilk yerdir.
    await tx.insert(matchTreats).values({ matchId, seat: seating.seat, slot: own.length, itemId: item, price, commandId })
    served = true
    return { treats: await readTreats(tx, matchId), gold }
  })
  if (served) notify({ type: 'treat', id: matchId })
  return result
}
