import 'server-only'
import { and, eq } from 'drizzle-orm'
import type { AvatarId } from '@/avatars'
import { colors, type Color, type GameState } from '@/game'
import type { Database, Transaction } from '@/server/db/client'
import { matchEvents, matches, matchPlayers, profiles } from '@/server/db/schema'
import { parseEvent, type Ending, type MatchEvent } from './events'
import { clock, CorruptMatchError, points, toStored, type StoredMatch } from './store'

/** Katılımcının gördüğü maç. Kullanıcı kimliği ve e-posta taşımaz. */
export type MatchView = {
  readonly id: string
  /** Her olayda artar. İstemci daha küçük sürümlü görüntüyü yok sayar. */
  readonly revision: number
  readonly state: GameState
  readonly ending: (Ending & { readonly points: 1 | 2 | 3 }) | null
  /** Bu sürümü doğuran olay. Pas geçen zar yalnız burada görünür. */
  readonly last: MatchEvent | null
  /** Sıradaki oyuncunun kalan süresi. Cihaz saatine güvenmemek için son tarih değil süre gider. */
  readonly remainingMs: number | null
  readonly seat: Color
  readonly players: Readonly<Record<Color, { readonly name: string; readonly avatar: AvatarId }>>
}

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

export function toView({ id, revision, state, ending, deadlineAt }: StoredMatch, last: MatchEvent | null, now: Date, { seat, players }: Seating): MatchView {
  return {
    id, revision, state, last, seat, players,
    ending: ending && { ...ending, points: points[ending.kind] },
    remainingMs: deadlineAt && Math.max(0, deadlineAt.getTime() - now.getTime()),
  }
}

/** Kilit almaz ve hiçbir şey yazmaz. Durum, son olay ve saat tek sorgudan geldiği için aynı ana aittir. */
export async function readMatchView(database: Database | Transaction, matchId: string, seating: Seating): Promise<MatchView> {
  const [row] = await database.select({ match: matches, last: matchEvents.payload, now: clock }).from(matches)
    .leftJoin(matchEvents, and(eq(matchEvents.matchId, matches.id), eq(matchEvents.revision, matches.revision)))
    .where(eq(matches.id, matchId))
  if (!row) throw new CorruptMatchError('Koltuğu olan maç bulunamadı')
  return toView(toStored(row.match), parseEvent(row.last), row.now, seating)
}
