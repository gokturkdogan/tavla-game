import type { Color } from '@/game'
import type { From, To } from '@/play/draft'
import type { Spot } from '@/scene/layout'

/** Taslaktaki yeri masadaki fiziksel yere çevirir. */
export const spotOf = (player: Color, place: From | To): Spot =>
  typeof place === 'number' ? place : `${place}${player}`

/** Masadaki yerin oynayan için anlamı. Rakibin barı ve cebi oynanamaz. */
export function placeOf(player: Color, spot: Spot | null): From | To | null {
  if (spot === `bar${player}`) return 'bar'
  if (spot === `off${player}`) return 'off'
  return typeof spot === 'number' ? spot : null
}
