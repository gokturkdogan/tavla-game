import 'server-only'
import { createHash } from 'node:crypto'
import { and, eq, lte } from 'drizzle-orm'
import type { Color } from '@/game'
import type { ErrorKey } from '@/i18n/messages/hata'
import type { MatchView } from '@/play/match-view'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { commandReceipts, matches, matchPlayers } from '@/server/db/schema'
import { silent, type Notify } from '@/server/live/notify'
import { decide, openingRolls, overdue, type Command } from './command'
import { rollDie } from './dice'
import { startPosition } from './events'
import { clock, createMatch, databaseNow, lockMatch, recordEvents, type StoredMatch } from './store'
import { readMatchView, readSeating } from './view'

/** İki oyuncu eşleşince çağrılır. Maç, açılış zarları ve ilk turun süresi aynı işlemde yazılır, açılışı yapılmamış maç görünmez. */
export async function startMatch(tx: Transaction, players: Readonly<Record<Color, string>>, rematchOf?: string): Promise<StoredMatch> {
  const id = await createMatch(tx, players, rematchOf)
  return recordEvents(tx, { id, ...startPosition, revision: 0, deadlineAt: null }, openingRolls(rollDie), await databaseNow(tx))
}

/** Ret nedeni varken de görüntü günceldir, istemci onunla eşitlenir. */
export type Outcome = { readonly match: MatchView; readonly refusal: ErrorKey | null }

const hashOf = (command: Command) => createHash('sha256').update(JSON.stringify([
  command.type, command.expectedRevision, command.type === 'submitTurn' ? command.steps.map(({ from, to, die }) => [from, to, die]) : null,
])).digest('hex')

/**
 * Komutu tek işlemde uygular: üyelik, kilit, makbuz, saat, karar, yazma. Söz commit'ten sonra çözülür.
 * Geç hamlenin yol açtığı süre aşımı da normal dönüşle commit edilir, hata atılsaydı kayıt geri alınırdı.
 * Maç yoksa veya kullanıcı katılımcı değilse null döner. Rakibe yalnız yazılan değişiklik, commit'ten sonra duyurulur.
 */
export async function runCommand(database: Database, matchId: string, userId: string, command: Command, notify: Notify = silent): Promise<Outcome | null> {
  let written = false
  const outcome = await transact(database, async (tx): Promise<Outcome | null> => {
    const seating = await readSeating(tx, matchId, userId)
    const match = seating && await lockMatch(tx, matchId)
    if (!match) return null

    const receipt = { actorId: userId, scope: `match:${matchId}`, commandId: command.commandId }
    const bodyHash = hashOf(command)
    const [seen] = await tx.select({ bodyHash: commandReceipts.bodyHash }).from(commandReceipts).where(and(
      eq(commandReceipts.actorId, receipt.actorId), eq(commandReceipts.scope, receipt.scope), eq(commandReceipts.commandId, receipt.commandId),
    ))
    // Uygulanmış komutun tekrarı maçın bugünkü hâlini alır. İlk yanıtın eski görüntüsü istemciyi geri götürürdü.
    if (seen) return { match: await readMatchView(tx, matchId, seating), refusal: seen.bodyHash === bodyHash ? null : 'beklenmeyen' }

    const now = await databaseNow(tx)
    const { events, refusal } = decide(match, seating.seat, command, now, rollDie)
    if (events.length === 0) return { match: await readMatchView(tx, matchId, seating), refusal }
    const saved = await recordEvents(tx, match, events, now)
    written = true
    // Makbuz yalnız uygulanan komuta yazılır, reddedilen komut aynı kimlikle yeniden denenebilir.
    if (!refusal) await tx.insert(commandReceipts).values({ ...receipt, bodyHash, resultRevision: saved.revision })
    return { match: await readMatchView(tx, matchId, seating, now), refusal }
  })
  if (written && outcome) notify({ type: 'match', id: matchId, revision: outcome.match.revision })
  return outcome
}

/** Oyuncunun süresi geçmiş maçını kapatır. Yeni eşleşme isteğinden önce çağrılır, sürekli çalışan bir zamanlayıcı yoktur. */
export async function settleOverdue(database: Database, userId: string, notify: Notify = silent): Promise<void> {
  const [found] = await database.select({ id: matches.id }).from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matchPlayers.userId, userId), eq(matchPlayers.matchStatus, 'active'), lte(matches.deadlineAt, clock)))
  if (!found) return
  const saved = await transact(database, async tx => {
    const match = await lockMatch(tx, found.id)
    const now = await databaseNow(tx)
    const late = match && overdue(match, now)
    return late ? recordEvents(tx, match, [late], now) : null
  })
  if (saved) notify({ type: 'match', id: saved.id, revision: saved.revision })
}
