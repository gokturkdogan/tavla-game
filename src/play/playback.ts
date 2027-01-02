import { applyAction, playSteps, type Board, type GameState } from '@/game'
import type { MatchEvent, MatchView } from './match-view'
import { addGains, gainsOf, type Gain } from './rewards'

/** Sırada bekleyebilecek en çok hareket. Daha geride kalan ekran aradakileri oynatmaz, son duruma geçer. */
export const MAX_FRAMES = 4

/** `path`: hamle öncesinden son tahtaya kadar her adım. Rakibin pulları bu sırayla oynar. `gains`: bu olayın kazandırdıkları. */
export type Frame = MatchView & { readonly path?: readonly Board[]; readonly gains?: readonly Gain[] }

/**
 * Ekranda görünen an ile sunucudan bilinen son an arasındaki kareler. Rakip iki sorgu arasında zar atıp oynadıysa
 * ikisi de sırayla görünür. Gösterim karar vermez: komutlar her zaman `latest` sürümüyle gider.
 */
export type Playback = {
  readonly shown: Frame
  readonly next: readonly Frame[]
  /** `shown` hareketini henüz bitirmedi. */
  readonly moving: boolean
  /** `shown` geçmişten devralındı. Zar atılmaz, pul uçmaz, ses çalmaz. */
  readonly still: boolean
}

export const startPlayback = (shown: MatchView): Playback => ({ shown, next: [], moving: true, still: false })
export const latest = ({ shown, next }: Playback): Frame => next.at(-1) ?? shown

/** Hamlenin ara tahtaları, hamle öncesinden son tahtaya. Hamle olmayan olayda boştur. */
export function pathOf(state: GameState, event: MatchEvent): { path?: readonly Board[] } {
  if (event.type !== 'turn' || state.phase !== 'move') return {}
  const { board, player, dice } = state
  const path = [board]
  for (let count = 1; count <= event.steps.length; count++) {
    const played = playSteps(board, player, dice, event.steps.slice(0, count))
    if (!played.ok) return {}
    path.push(played.draft.board)
  }
  return { path }
}

/** Aradaki olayları motorla yeniden kurar. Son kare her zaman sunucunun kendi görüntüsüdür. Olay eksik veya uyumsuzsa yalnız o kalır. */
function framesBetween(from: MatchView, to: MatchView, events: readonly MatchEvent[]): Frame[] {
  // Kendi komutunun yanıtı olay taşımaz: tahta zaten oynanmıştır, yalnız kazancı gösterilir.
  if (events.length === 0 && to.last && to.revision === from.revision + 1) return [{ ...to, gains: gainsOf(from.state, to.last, to.state, to.revision) }]
  if (events.length !== to.revision - from.revision) return [to]
  const frames: Frame[] = []
  let { state, roll, scores } = from
  for (const [index, event] of events.slice(0, -1).entries()) {
    const result = 'kind' in event ? null : applyAction(state, event)
    if (!result?.ok) return [to]
    const path = pathOf(state, event)
    const revision = from.revision + index + 1
    const gains = gainsOf(state, event, result.state, revision)
    state = result.state
    scores = addGains(scores, gains)
    if (event.type === 'roll') roll = { id: revision, dice: event.dice, colors: [event.player, event.player] }
    frames.push({ ...to, ...path, gains, scores, revision, state, roll, last: event, ending: null, remainingMs: null })
  }
  const event = events.at(-1)!
  return [...frames, { ...to, ...pathOf(state, event), gains: gainsOf(state, event, to.state, to.revision) }]
}

/**
 * Sunucudan gelen görüntüyü ekler. Eski ve yinelenen sürüm atılır. `resumed` ise ekran gizliyken kaçanlar oynatılmaz.
 */
export function receive(playback: Playback, match: MatchView, events: readonly MatchEvent[] = [], resumed = false): Playback {
  const known = latest(playback)
  if (match.revision <= known.revision) {
    // Gizlenen sekmede yarım kalan kareler de geçmiştir.
    return resumed && playback.next.length > 0 ? { shown: known, next: [], moving: true, still: true } : playback
  }
  const queue = [...playback.next, ...framesBetween(known, match, events)]
  if (resumed || queue.length > MAX_FRAMES) return { shown: match, next: [], moving: true, still: true }
  return playback.moving ? { ...playback, next: queue } : { shown: queue[0]!, next: queue.slice(1), moving: true, still: false }
}

/** Görünen kare hareketini bitirdi. Sırada kare varsa o başlar. */
export function settle(playback: Playback): Playback {
  const [frame, ...next] = playback.next
  return frame ? { shown: frame, next, moving: true, still: false } : { ...playback, moving: false, still: false }
}

/** Bitiş haberi gelmeyen hareket oyunu bekletmez. */
export const skip = (playback: Playback): Playback => ({ shown: latest(playback), next: [], moving: true, still: true })
