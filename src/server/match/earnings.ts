import 'server-only'
import { eq, sql, type AnyColumn } from 'drizzle-orm'
import { colors, type Color } from '@/game'
import { MIN_EVENTS, type Gain, type GainKind } from '@/play/rewards'
import type { Transaction } from '@/server/db/client'
import { matchPlayers, matchScores, wallets } from '@/server/db/schema'

/** Kazancın sayıldığı istatistik. Galibiyet zaten maç kaydındadır. */
const counters = { cift: 'doubles', kapi: 'doors', kirma: 'hits', ilkPul: 'borneOff', pul: 'borneOff', galibiyet: null } as const satisfies Record<GainKind, string | null>
const columns = ['points', 'gold', 'doubles', 'doors', 'hits', 'borneOff'] as const
type Earnings = Record<(typeof columns)[number], number>

const sumOf = (gains: readonly Gain[], seat: Color): Earnings => {
  const sum: Earnings = { points: 0, gold: 0, doubles: 0, doors: 0, hits: 0, borneOff: 0 }
  for (const { kind, player, points, gold, count } of gains) {
    if (player !== seat) continue
    sum.points += points
    sum.gold += gold
    const counter = counters[kind]
    if (counter) sum[counter] += count
  }
  return sum
}

/** Var olan satıra ekler. `excluded` yazılmak istenen satırdır. */
const added = (table: Record<keyof Earnings, AnyColumn>) =>
  Object.fromEntries(columns.map(name => [name, sql`${table[name]} + ${sql.raw(`excluded."${table[name].name}"`)}`]))

/** Kilitli maçta olayların kazandırdıklarını koltuklara ekler. */
export async function recordGains(tx: Transaction, matchId: string, gains: readonly Gain[]): Promise<void> {
  const rows = colors.filter(seat => gains.some(({ player }) => player === seat)).map(seat => ({ matchId, seat, ...sumOf(gains, seat) }))
  if (rows.length === 0) return
  await tx.insert(matchScores).values(rows).onConflictDoUpdate({ target: [matchScores.matchId, matchScores.seat], set: added(matchScores) })
}

/**
 * Biten maçın kazancını iki cüzdana ekler. Maç bir kez biter ve bu yazma onunla aynı işlemdedir, bu yüzden ödül yinelenmez.
 * Çok kısa maç cüzdana yazılmaz.
 */
export async function payOut(tx: Transaction, matchId: string, revision: number): Promise<void> {
  if (revision <= MIN_EVENTS) return
  const rows = await tx.select({
    userId: matchPlayers.userId, points: matchScores.points, gold: matchScores.gold,
    doubles: matchScores.doubles, doors: matchScores.doors, hits: matchScores.hits, borneOff: matchScores.borneOff,
  }).from(matchScores)
    .innerJoin(matchPlayers, sql`${matchPlayers.matchId} = ${matchScores.matchId} and ${matchPlayers.seat} = ${matchScores.seat}`)
    .where(eq(matchScores.matchId, matchId))
  if (rows.length === 0) return
  // Cüzdan kilitleri her yerde aynı sırada alınır.
  rows.sort((a, b) => (a.userId < b.userId ? -1 : 1))
  await tx.insert(wallets).values(rows).onConflictDoUpdate({ target: wallets.userId, set: { ...added(wallets), updatedAt: new Date() } })
}
