import { applyAction } from '@/game'
import type { MatchEvent, MatchView } from './match-view'

/** Sırada bekleyebilecek en çok hareket. Daha geride kalan ekran aradakileri oynatmaz, son duruma geçer. */
export const MAX_FRAMES = 4

/**
 * Ekranda görünen an ile sunucudan bilinen son an arasındaki kareler. Rakip iki sorgu arasında zar atıp oynadıysa
 * ikisi de sırayla görünür. Gösterim karar vermez: komutlar her zaman `latest` sürümüyle gider.
 */
export type Playback = {
  readonly shown: MatchView
  readonly next: readonly MatchView[]
  /** `shown` hareketini henüz bitirmedi. */
  readonly moving: boolean
  /** `shown` geçmişten devralındı. Zar atılmaz, pul uçmaz, ses çalmaz. */
  readonly still: boolean
}

export const startPlayback = (shown: MatchView): Playback => ({ shown, next: [], moving: true, still: false })
export const latest = ({ shown, next }: Playback): MatchView => next.at(-1) ?? shown

/** Aradaki olayları motorla yeniden kurar. Son kare her zaman sunucunun kendi görüntüsüdür. Olay eksik veya uyumsuzsa yalnız o kalır. */
function framesBetween(from: MatchView, to: MatchView, events: readonly MatchEvent[]): MatchView[] {
  if (events.length !== to.revision - from.revision) return [to]
  const frames: MatchView[] = []
  let { state, roll } = from
  for (const [index, event] of events.slice(0, -1).entries()) {
    const result = 'kind' in event ? null : applyAction(state, event)
    if (!result?.ok) return [to]
    state = result.state
    const revision = from.revision + index + 1
    if (event.type === 'roll') roll = { id: revision, dice: event.dice, colors: [event.player, event.player] }
    frames.push({ ...to, revision, state, roll, last: event, ending: null, remainingMs: null })
  }
  return [...frames, to]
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
