import type { Effect } from '@/audio/sound'
import type { Color, GameState } from '@/game'
import type { Roll } from '@/scene/dice'
import type { Contact } from '@/scene/contact'

export const contactSound: Record<Contact['kind'], Effect> = { die: 'zar', checker: 'pul', hit: 'kir', tray: 'cep', treat: 'ikram', coin: 'altin', gain: 'puan' }

/**
 * Durumun duyurduğu an. `key` aynı durum yeniden gelince değişmez, böylece yinelenen sunucu olayı ikinci kez çalmaz.
 * `winner` tahta bitmeden sonuçlanan maç içindir. Aynı cihazda iki kişi oynarken her sıra ve her galibiyet duyulur.
 */
export function cueOf(state: GameState, roll: Roll | null, seats: readonly Color[], winner = state.phase === 'over' ? state.result.winner : null): { key: string; sound: Effect } | null {
  const id = roll?.id ?? 0
  if (winner) return { key: `son ${id}`, sound: seats.includes(winner) ? 'kazanma' : 'kayip' }
  // Açılış atışı iki kez sıra verir: önce kazanana, onun hamlesinden sonra rakibine. Anahtar bu yüzden rengi de taşır.
  // Açılışta büyük atan, kendi ayrı zarını atmadan oynamaya başlar.
  const opened = state.phase === 'move' && roll !== null && roll.colors[0] !== roll.colors[1]
  if ((state.phase === 'roll' || opened) && seats.includes(state.player)) return { key: `sira ${id} ${state.player}`, sound: 'sira' }
  return null
}
