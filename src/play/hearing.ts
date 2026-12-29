import type { Color } from '@/game'
import { SAY_FRESH_MS } from '@/says'
import type { Say } from './match-view'

/** Koltukların son sözü. `fresh` ekran açıkken yeni gelendir, yalnız o balonla görünür. */
export type Heard = Readonly<Partial<Record<Color, Say & { readonly fresh: boolean }>>>

/** İki koltuğun toplam söz sayısı. Sunucu bunu kendi sayısıyla karşılaştırır. */
export const saidCount = (heard: Heard): number => (heard.A?.no ?? 0) + (heard.B?.no ?? 0)

/** Ekran açılırken bilinen sözler yeniden konuşmaz. */
export const alreadyHeard = (says: readonly Say[]): Heard => Object.fromEntries(says.map(say => [say.seat, { ...say, fresh: false }]))

/** Yeni sözü alır. Geciken yanıttaki eski söz ve çok geç gelen söz balon açmaz. Yeni bir şey yoksa aynı nesne döner. */
export function hearSays(heard: Heard, says: readonly Say[]): Heard {
  const next = says.filter(({ seat, no }) => no > (heard[seat]?.no ?? 0))
  if (next.length === 0) return heard
  return { ...heard, ...Object.fromEntries(next.map(say => [say.seat, { ...say, fresh: say.ageMs <= SAY_FRESH_MS }])) }
}
