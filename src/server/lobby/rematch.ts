import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import { opponent, type Color } from '@/game'
import { lobbyPolicy } from '@/lobby-policy'
import type { Rematch } from '@/play/match-view'
import { transact, type Database, type Transaction } from '@/server/db/client'
import { matches, matchPlayers, rematchVotes } from '@/server/db/schema'
import { RequestError } from '@/server/http'
import { silent, type Notify } from '@/server/live/notify'
import { startMatch } from '@/server/match/run'
import { clock } from '@/server/match/store'
import { closeWaits, lockPlayers, readPlace } from './place'

type Seats = Record<Color, string>

const fresh = sql<boolean>`${rematchVotes.updatedAt} > ${clock} - ${lobbyPolicy.rematchSeconds} * interval '1 second'`

async function readSeats(database: Database | Transaction, matchId: string): Promise<Seats> {
  const rows = await database.select({ seat: matchPlayers.seat, userId: matchPlayers.userId }).from(matchPlayers).where(eq(matchPlayers.matchId, matchId))
  return Object.fromEntries(rows.map(({ seat, userId }) => [seat, userId])) as Seats
}

/** Biten maçın rövanş durumu. Yazmaz. Yenilenmeyen istek düşmüş sayılır. */
export async function readRematch(database: Database | Transaction, matchId: string, seat: Color): Promise<Rematch> {
  const seats = await readSeats(database, matchId)
  const [next] = await database.select({ id: matches.id }).from(matches).where(eq(matches.rematchOf, matchId))
  const votes = await database.select({
    userId: rematchVotes.userId, accepted: rematchVotes.accepted, fresh,
  }).from(rematchVotes).where(eq(rematchVotes.matchId, matchId))
  const rivalId = seats[opponent(seat)]
  const [mine, theirs] = [seats[seat], rivalId].map(userId => votes.find(vote => vote.userId === userId))
  const rivalFree = (await readPlace(database, rivalId)).kind === 'idle'
  return {
    accepted: mine?.accepted === true && mine.fresh,
    rival: !rivalFree || theirs?.accepted === false ? 'gone' : theirs?.fresh ? 'accepted' : 'undecided',
    matchId: next?.id ?? null,
  }
}

/**
 * Oyu yazar. İki taze kabul ve iki boş oyuncu varsa renkler değişerek tek yeni maç açılır.
 * Rakibe yalnız yeni karar ve açılan maç duyurulur, bekleyen isteğin tazelenmesi duyurulmaz.
 */
export async function voteRematch(database: Database, matchId: string, seat: Color, accepted: boolean, notify: Notify = silent): Promise<Rematch> {
  let news = false
  const rematch = await transact(database, async tx => {
    const seats = await readSeats(tx, matchId)
    await lockPlayers(tx, seats.A, seats.B)
    const [match] = await tx.select({ status: matches.status }).from(matches).where(eq(matches.id, matchId))
    if (match!.status !== 'finished') throw new RequestError(409, 'hamleSirasi')
    const [previous] = await tx.select({ accepted: rematchVotes.accepted, fresh }).from(rematchVotes)
      .where(and(eq(rematchVotes.matchId, matchId), eq(rematchVotes.userId, seats[seat])))
    news = previous?.accepted !== accepted || (accepted && !previous.fresh)
    await tx.insert(rematchVotes).values({ matchId, userId: seats[seat], accepted, updatedAt: clock })
      .onConflictDoUpdate({ target: [rematchVotes.matchId, rematchVotes.userId], set: { accepted, updatedAt: clock } })

    const rematch = await readRematch(tx, matchId, seat)
    const free = (await readPlace(tx, seats[seat])).kind === 'idle'
    if (rematch.matchId || !rematch.accepted || rematch.rival !== 'accepted' || !free) return rematch
    // Süresi geçmiş bekleyiş kayıtları yeni maçtan önce kapanır.
    for (const userId of [seats.A, seats.B]) await closeWaits(tx, userId)
    const { id } = await startMatch(tx, { A: seats.B, B: seats.A }, matchId)
    news = true
    return { ...rematch, matchId: id }
  })
  if (news) notify({ type: 'rematch', id: matchId })
  return rematch
}
