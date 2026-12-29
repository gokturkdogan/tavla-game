import 'server-only'
import { eq } from 'drizzle-orm'
import { opponent } from '@/game'
import { HOOKAH_SLOT, isHookah, treatPrices, TREATS_PER_PLAYER, type TreatId } from '@/shop'
import type { Serving } from '@/play/match-view'
import { transact, type Database } from '@/server/db/client'
import { matchTreats } from '@/server/db/schema'
import { RequestError } from '@/server/http'
import { silent, type Notify } from '@/server/live/notify'
import { lockMatch } from '@/server/match/store'
import { readSeating, readTreats } from '@/server/match/view'
import { readGold, spend } from './store'

/** `gift` ikramı rakibin önüne koyar. */
export type Order = { readonly item: TreatId; readonly gift: boolean }

/**
 * İkramı maçın masasına koyar, altını isteyen öder. Yerler sırayla dolar ve başa döner: üçü de doluysa yeni ikram
 * en eskisinin yerine gelir. Nargilenin yeri ayrıdır. Maç kilitlenir: aynı anda biten maça ikram konmaz, iki istek aynı sırayı alamaz.
 * Aynı `commandId` ikinci kez altın almaz. Maç yoksa veya kullanıcı katılımcı değilse null döner.
 */
export async function serveTreat(database: Database, matchId: string, userId: string, commandId: string, { item, gift }: Order, notify: Notify = silent): Promise<Serving | null> {
  let served = false
  const result = await transact(database, async (tx): Promise<Serving | null> => {
    const seating = await readSeating(tx, matchId, userId)
    const match = seating && await lockMatch(tx, matchId)
    if (!match) return null
    const orders = await tx.select({ seat: matchTreats.seat, slot: matchTreats.slot, commandId: matchTreats.commandId })
      .from(matchTreats).where(eq(matchTreats.matchId, matchId))
    if (orders.some(order => order.commandId === commandId.toLowerCase())) return { treats: await readTreats(tx, matchId), gold: await readGold(tx, userId) }
    if (match.ending) throw new RequestError(409, 'macBitti')
    const seat = gift ? opponent(seating.seat) : seating.seat
    const slot = isHookah(item) ? HOOKAH_SLOT : orders.filter(order => order.seat === seat && order.slot !== HOOKAH_SLOT).length % TREATS_PER_PLAYER
    const price = treatPrices[item]
    const gold = await spend(tx, userId, price)
    await tx.insert(matchTreats).values({ matchId, seat, slot, itemId: item, price, gift, commandId })
    served = true
    return { treats: await readTreats(tx, matchId), gold }
  })
  if (served) notify({ type: 'treat', id: matchId })
  return result
}
