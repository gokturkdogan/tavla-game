import 'server-only'
import { and, asc, desc, eq, gt, lte, sql } from 'drizzle-orm'
import { colors } from '@/game'
import type { MatchEvent, MatchView, Player, Treat } from '@/play/match-view'
import { MIN_EVENTS, noScores, type Points, type Scores } from '@/play/rewards'
import { playerColumns } from '@/server/account/look'
import type { Database, Transaction } from '@/server/db/client'
import { matchEvents, matches, matchPlayers, matchScores, matchTreats, profiles, wallets } from '@/server/db/schema'
import { parseEvent } from './events'
import { clock, CorruptMatchError, points, toStored } from './store'

export type Seating = Pick<MatchView, 'seat' | 'players'>

/** Kullanıcının koltuğu ve iki profil. Maç yoksa veya kullanıcı katılımcı değilse null, ikisi dışarıdan ayırt edilmez. */
export async function readSeating(database: Database | Transaction, matchId: string, userId: string): Promise<Seating | null> {
  const rows = await database.select({ seat: matchPlayers.seat, userId: matchPlayers.userId, ...playerColumns })
    .from(matchPlayers).innerJoin(profiles, eq(profiles.userId, matchPlayers.userId)).where(eq(matchPlayers.matchId, matchId))
  const own = rows.find(row => row.userId === userId)
  if (!own) return null
  const [A, B] = colors.map((color): Player | undefined => {
    const row = rows.find(({ seat }) => seat === color)
    return row && { name: row.name, avatar: row.avatar, frame: row.frame, effect: row.effect }
  })
  if (!A || !B) throw new CorruptMatchError('Maçın bir koltuğu boş')
  return { seat: own.seat, players: { A, B } }
}

/** Maç satırıyla aynı sorguda okunur, kazanç ve ikram başka bir ana ait olamaz. */
const scoresOf = sql<Partial<Scores> | null>`(select json_object_agg(${matchScores.seat}, json_build_object('points', ${matchScores.points}, 'gold', ${matchScores.gold}))
  from ${matchScores} where ${matchScores.matchId} = ${matches.id})`
/** Cüzdandaki puan. Maç bittiyse kazancı cüzdana geçmiştir, iki kez sayılmasın diye düşülür. */
const baseOf = sql<Points>`(select json_object_agg(${matchPlayers.seat}, coalesce(${wallets.points}, 0)
    - case when ${matches.status} = 'finished' and ${matches.revision} > ${MIN_EVENTS} then coalesce(${matchScores.points}, 0) else 0 end)
  from ${matchPlayers} left join ${wallets} on ${wallets.userId} = ${matchPlayers.userId}
  left join ${matchScores} on ${matchScores.matchId} = ${matchPlayers.matchId} and ${matchScores.seat} = ${matchPlayers.seat}
  where ${matchPlayers.matchId} = ${matches.id})`
const treatsOf = sql<Treat[] | null>`(select json_agg(json_build_object('seat', ${matchTreats.seat}, 'slot', ${matchTreats.slot}, 'item', ${matchTreats.itemId}) order by ${matchTreats.createdAt}, ${matchTreats.seat}, ${matchTreats.slot})
  from ${matchTreats} where ${matchTreats.matchId} = ${matches.id})`
const treatCount = sql<number>`(select count(*)::int from ${matchTreats} where ${matchTreats.matchId} = ${matches.id})`

/** Masadaki ikramlar, konma sırasıyla. */
export async function readTreats(database: Database | Transaction, matchId: string): Promise<readonly Treat[]> {
  return database.select({ seat: matchTreats.seat, slot: matchTreats.slot, item: matchTreats.itemId }).from(matchTreats)
    .where(eq(matchTreats.matchId, matchId)).orderBy(asc(matchTreats.createdAt), asc(matchTreats.seat), asc(matchTreats.slot))
}

export type Version = Pick<MatchView, 'seat' | 'revision' | 'remainingMs'> & { readonly finished: boolean; readonly treats: number }

/** Düzenli sorgunun tek okuması: üyelik, sürüm, ikram sayısı ve süre birlikte gelir. Maç yoksa veya kullanıcı katılımcı değilse null. */
export async function readVersion(database: Database, matchId: string, userId: string): Promise<Version | null> {
  const [row] = await database.select({ seat: matchPlayers.seat, revision: matches.revision, status: matches.status, deadlineAt: matches.deadlineAt, treats: treatCount, now: clock })
    .from(matchPlayers).innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matchPlayers.matchId, matchId), eq(matchPlayers.userId, userId)))
  if (!row) return null
  return { seat: row.seat, revision: row.revision, finished: row.status === 'finished', treats: row.treats, remainingMs: remaining(row.deadlineAt, row.now) }
}

const remaining = (deadlineAt: Date | null, now: Date) => deadlineAt && Math.max(0, deadlineAt.getTime() - now.getTime())

/** İki sürüm arasında olanlar, sırayla. İlk sürüm hariç, son sürüm dahildir. */
export async function readEvents(database: Database, matchId: string, after: number, until: number): Promise<MatchEvent[]> {
  const rows = await database.select({ payload: matchEvents.payload }).from(matchEvents)
    .where(and(eq(matchEvents.matchId, matchId), gt(matchEvents.revision, after), lte(matchEvents.revision, until))).orderBy(asc(matchEvents.revision))
  return rows.map(({ payload }) => {
    const event = parseEvent(payload)
    if (!event) throw new CorruptMatchError('Olay okunamadı')
    return event
  })
}

function toRoll(id: number | null, payload: unknown): MatchView['roll'] {
  const event = parseEvent(payload)
  if (id === null || !event) return null
  if (event.type === 'opening') return { id, dice: [event.dice.A, event.dice.B], colors: ['A', 'B'] }
  return event.type === 'roll' ? { id, dice: event.dice, colors: [event.player, event.player] } : null
}

/**
 * Kilit almaz ve hiçbir şey yazmaz. Durum, son olay, son atış ve saat tek sorgudan geldiği için aynı ana aittir.
 * Komut yanıtı kararın verildiği anı `at` ile geçirir.
 */
export async function readMatchView(database: Database | Transaction, matchId: string, { seat, players }: Seating, at?: Date): Promise<MatchView> {
  const thrown = database.select({ id: matchEvents.revision, payload: matchEvents.payload }).from(matchEvents)
    .where(and(eq(matchEvents.matchId, matches.id), sql`${matchEvents.payload}->>'type' in ('opening', 'roll')`))
    .orderBy(desc(matchEvents.revision)).limit(1).as('atis')
  const [row] = await database.select({ match: matches, last: matchEvents.payload, rollId: thrown.id, roll: thrown.payload, base: baseOf, scores: scoresOf, treats: treatsOf, now: clock }).from(matches)
    .leftJoin(matchEvents, and(eq(matchEvents.matchId, matches.id), eq(matchEvents.revision, matches.revision)))
    .leftJoinLateral(thrown, sql`true`)
    .where(eq(matches.id, matchId))
  if (!row) throw new CorruptMatchError('Koltuğu olan maç bulunamadı')
  const { id, revision, state, ending, deadlineAt } = toStored(row.match)
  return {
    id, revision, state, seat, players, last: parseEvent(row.last), roll: toRoll(row.rollId, row.roll),
    ending: ending && { ...ending, points: points[ending.kind] },
    remainingMs: remaining(deadlineAt, at ?? row.now),
    base: row.base,
    scores: { ...noScores, ...row.scores },
    treats: row.treats ?? [],
  }
}
