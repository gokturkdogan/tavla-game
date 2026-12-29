import { colors, countAt, type Color, type GameState, type WinKind } from '@/game'
import type { MatchEvent } from './match-view'

/** Puan kazandıran işler. */
export type GainKind = 'cift' | 'kapi' | 'kirma' | 'ilkPul' | 'pul' | 'galibiyet'
/** Tek olayın bir kazancı. `point` kazancın tahtadaki yeridir, tahtada yeri olmayanda null. */
export type Gain = { readonly kind: GainKind; readonly player: Color; readonly points: number; readonly count: number; readonly point: number | null; readonly gold: number }

/** Bir işin puanı. Tur başına çok yapılan ucuz, nadir ve oyunu değiştiren pahalıdır. */
export const rates = { kapi: 3, pul: 2, cift: 5, kirma: 8, ilkPul: 12 } as const satisfies Record<Exclude<GainKind, 'galibiyet'>, number>
export const winRates: Readonly<Record<WinKind, { readonly points: number; readonly gold: number }>> = {
  normal: { points: 50, gold: 50 }, mars: { points: 80, gold: 100 }, katmerli: { points: 120, gold: 150 },
}
/** Bundan kısa maç cüzdana yazılmaz. Açılış ve iki tarafın ikişer turu sekiz olaydır, hemen teslim olarak altın toplanamaz. */
export const MIN_EVENTS = 8

/** Kapı: aynı renkten en az iki pulun durduğu hane. */
const isDoor = (state: GameState, color: Color, point: number) => countAt(state.board, color, point) >= 2

/**
 * Olayın kazandırdıkları. Saf ve belirlenimcidir: sunucu cüzdana bunu yazar, ekran aynı işlevle animasyonunu bulur.
 * `before` ve `after` olaydan önceki ve sonraki durum, `revision` olayın sürümüdür.
 */
export function gainsOf(before: GameState, event: MatchEvent, after: GameState, revision: number): readonly Gain[] {
  const gains: Gain[] = []
  const gain = (kind: Exclude<GainKind, 'galibiyet'>, player: Color, point: number | null, count = 1) =>
    gains.push({ kind, player, point, count, points: rates[kind] * count, gold: 0 })
  const win = (player: Color, kind: WinKind) => {
    if (revision > MIN_EVENTS) gains.push({ kind: 'galibiyet', player, point: null, count: 1, ...winRates[kind] })
  }

  if (event.type === 'roll' && event.dice[0] === event.dice[1]) gain('cift', event.player, null)
  if (event.type === 'turn') {
    const { player, steps } = event
    const rival = player === 'A' ? 'B' : 'A'
    // Kırılan pulun yeri: turdan önce rakibin tek pulunun durduğu, oyuncunun bastığı haneler.
    const struck = new Set(steps.flatMap(({ to }) => (to !== 'off' && countAt(before.board, rival, to) === 1 ? [to] : [])))
    for (const point of struck) gain('kirma', player, point)
    // Kapı turun sonunda sayılır, hamle ortasında açılıp kapanan haneye puan verilmez.
    for (let point = 1; point <= before.board.points.length; point++) {
      if (isDoor(after, player, point) && !isDoor(before, player, point)) gain('kapi', player, point)
    }
    const had = before.board.off[player]
    const taken = after.board.off[player] - had
    const first = had === 0 && taken > 0 ? 1 : 0
    if (first) gain('ilkPul', player, null)
    if (taken > first) gain('pul', player, null, taken - first)
  }
  if ('kind' in event) win(event.player === 'A' ? 'B' : 'A', event.kind)
  else if (after.phase === 'over') win(after.result.winner, after.result.kind)
  return gains
}

/** Oyuncunun bir maçtaki birikimi. */
export type Score = { readonly points: number; readonly gold: number }
export type Scores = Readonly<Record<Color, Score>>
export const noScores: Scores = { A: { points: 0, gold: 0 }, B: { points: 0, gold: 0 } }

/** Koltuk başına genel puan. */
export type Points = Readonly<Record<Color, number>>

/** Masada görünen genel puan: süren maçın kazancı üstüne eklenir. Çok kısa biten maçın kazancı cüzdana geçmediği için sayılmaz. */
export function totalPoints(base: Points, scores: Scores, revision: number, ended: boolean): Points {
  const counted = !ended || revision > MIN_EVENTS
  return { A: base.A + (counted ? scores.A.points : 0), B: base.B + (counted ? scores.B.points : 0) }
}

export function addGains(scores: Scores, gains: readonly Gain[]): Scores {
  if (gains.length === 0) return scores
  const [A, B] = colors.map(color => gains.filter(({ player }) => player === color)
    .reduce((sum, { points, gold }) => ({ points: sum.points + points, gold: sum.gold + gold }), scores[color]))
  return { A: A!, B: B! }
}

