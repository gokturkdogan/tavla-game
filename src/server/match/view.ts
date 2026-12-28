import 'server-only'
import { and, desc, eq, sql } from 'drizzle-orm'
import { colors } from '@/game'
import type { MatchView } from '@/play/match-view'
import type { Database, Transaction } from '@/server/db/client'
import { matchEvents, matches, matchPlayers, profiles } from '@/server/db/schema'
import { parseEvent } from './events'
import { clock, CorruptMatchError, points, toStored } from './store'

export type Seating = Pick<MatchView, 'seat' | 'players'>

/** Kullanıcının koltuğu ve iki profil. Maç yoksa veya kullanıcı katılımcı değilse null, ikisi dışarıdan ayırt edilmez. */
export async function readSeating(database: Database | Transaction, matchId: string, userId: string): Promise<Seating | null> {
  const rows = await database.select({ seat: matchPlayers.seat, userId: matchPlayers.userId, name: profiles.displayName, avatar: profiles.avatarId })
    .from(matchPlayers).innerJoin(profiles, eq(profiles.userId, matchPlayers.userId)).where(eq(matchPlayers.matchId, matchId))
  const own = rows.find(row => row.userId === userId)
  if (!own) return null
  const [A, B] = colors.map(color => rows.find(row => row.seat === color))
  if (!A || !B) throw new CorruptMatchError('Maçın bir koltuğu boş')
  return { seat: own.seat, players: { A: { name: A.name, avatar: A.avatar }, B: { name: B.name, avatar: B.avatar } } }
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
  const [row] = await database.select({ match: matches, last: matchEvents.payload, rollId: thrown.id, roll: thrown.payload, now: clock }).from(matches)
    .leftJoin(matchEvents, and(eq(matchEvents.matchId, matches.id), eq(matchEvents.revision, matches.revision)))
    .leftJoinLateral(thrown, sql`true`)
    .where(eq(matches.id, matchId))
  if (!row) throw new CorruptMatchError('Koltuğu olan maç bulunamadı')
  const { id, revision, state, ending, deadlineAt } = toStored(row.match)
  return {
    id, revision, state, seat, players, last: parseEvent(row.last), roll: toRoll(row.rollId, row.roll),
    ending: ending && { ...ending, points: points[ending.kind] },
    remainingMs: deadlineAt && Math.max(0, deadlineAt.getTime() - (at ?? row.now).getTime()),
  }
}
