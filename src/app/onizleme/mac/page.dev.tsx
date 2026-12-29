'use client'

import { use } from 'react'
import { initialBoard, type Board, type Color } from '@/game'
import type { MatchView, Rematch, Treat } from '@/play/match-view'
import type { BoardSetId, CheckerSetId, DiceSetId } from '@/shop'
import { OnlineMatch } from '@/ui/match/online-match'

const players = { A: { name: 'Işıl Щукина', avatar: 'ejder', frame: 'cerceve-alev', effect: 'isim-altin', checkers: null, dice: null, board: null }, B: { name: 'Kaptan Барбаросса', avatar: 'kaptan', frame: 'cerceve-neon', effect: 'isim-mavi', checkers: null, dice: null, board: null } } as const
const match: MatchView = {
  id: 'onizleme', revision: 4, seat: 'A', players, ending: null, remainingMs: 60_000,
  state: { phase: 'roll', board: initialBoard, player: 'A' },
  last: { type: 'turn', player: 'B', steps: [] },
  roll: { id: 3, dice: [5, 3], colors: ['B', 'B'] },
  base: { A: 1_250, B: 13_480 }, scores: { A: { points: 24, gold: 0 }, B: { points: 11, gold: 0 } }, treats: [], says: [],
}
const board = (points: Record<number, number>, bar: [number, number], off: [number, number]): Board => ({
  points: Array.from({ length: 24 }, (_, i) => points[i + 1] ?? 0), bar: { A: bar[0], B: bar[1] }, off: { A: off[0], B: off[1] },
})
const broken = board({ 24: 1, 13: 5, 8: 3, 6: 5, 1: -2, 12: -5, 17: -3, 19: -5 }, [1, 0], [0, 0])
const racing = board({ 6: 2, 5: 3, 3: 2, 1: 1, 19: -4, 21: -2, 24: -3 }, [0, 0], [7, 6])
/** `?ikram=N` ilk N ikramı masaya koyar. `?soz=N` N milisaniye önce söz gönderilmiş gibi açılır. */
const treats: readonly Treat[] = [
  { seat: 'A', slot: 0, item: 'cay' }, { seat: 'B', slot: 0, item: 'kahve' }, { seat: 'A', slot: 1, item: 'baklava' },
  { seat: 'B', slot: 1, item: 'karpuz' }, { seat: 'B', slot: 2, item: 'semaver' }, { seat: 'A', slot: 2, item: 'limonata' },
  { seat: 'A', slot: 3, item: 'nargile-elma' }, { seat: 'B', slot: 3, item: 'nargile-uzum' },
].map((treat, i) => ({ ...treat, gift: false, no: i + 1 }) as Treat)
const states: Record<string, Partial<MatchView>> = {
  acilis: { state: { phase: 'move', board: initialBoard, player: 'A', dice: [6, 4] }, last: { type: 'opening', dice: { A: 6, B: 4 } }, roll: { id: 4, dice: [6, 4], colors: ['A', 'B'] } },
  pas: { state: { phase: 'roll', board: broken, player: 'B' }, last: { type: 'roll', player: 'A', dice: [6, 6] }, roll: { id: 4, dice: [6, 6], colors: ['A', 'A'] } },
  toplama: { state: { phase: 'move', board: racing, player: 'B', dice: [6, 6] }, last: { type: 'roll', player: 'B', dice: [6, 6] }, roll: { id: 4, dice: [6, 6], colors: ['B', 'B'] }, remainingMs: 12_000 },
  sira: {},
  rakip: { state: { phase: 'roll', board: initialBoard, player: 'B' }, last: { type: 'turn', player: 'A', steps: [] } },
  hamle: { state: { phase: 'move', board: initialBoard, player: 'A', dice: [3, 1] }, last: { type: 'roll', player: 'A', dice: [3, 1] }, roll: { id: 4, dice: [3, 1], colors: ['A', 'A'] } },
  sure: { revision: 40, scores: { A: { points: 131, gold: 100 }, B: { points: 42, gold: 0 } }, ending: { winner: 'A', kind: 'mars', points: 2, reason: 'timeout' }, remainingMs: null },
  katmerli: {
    revision: 60, scores: { A: { points: 214, gold: 150 }, B: { points: 11, gold: 0 } },
    state: { phase: 'over', board: board({ 6: -1, 19: -8, 21: -6 }, [0, 0], [15, 0]), result: { winner: 'A', kind: 'katmerli', points: 3 } },
    last: { type: 'turn', player: 'A', steps: [] }, ending: { winner: 'A', kind: 'katmerli', points: 3, reason: 'board' }, remainingMs: null,
  },
  teslim: { ending: { winner: 'B', kind: 'normal', points: 1, reason: 'resign' }, remainingMs: null },
}

/** Yalnız geliştirmede açılan çevrimiçi maç ekranı. Sunucu yoktur, testler yanıtları kendisi verir. Örnek: /onizleme/mac?durum=sure&rakip=accepted&pul=pul-gul&zar=zar-neon&tahta=tahta-gul&rakipTahta=tahta-neon */
export default function MatchPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { durum = 'sira', rakip, koltuk, ikram = '0', soz, altin = '40', pul = null, zar = null, tahta = null, rakipTahta = null } = use(searchParams)
  const seat: Color = koltuk === 'B' ? 'B' : 'A'
  const rematch = rakip ? { accepted: false, rival: rakip as Rematch['rival'], matchId: null } : null
  const worn = { checkers: pul as CheckerSetId | null, dice: zar as DiceSetId | null }
  const boards = { [seat]: tahta, [seat === 'A' ? 'B' : 'A']: rakipTahta } as Record<Color, BoardSetId | null>
  return <OnlineMatch live={false} initial={{ ...match, players: { A: { ...players.A, ...worn, board: boards.A }, B: { ...players.B, ...worn, board: boards.B } }, ...states[durum], seat, treats: treats.slice(0, Number(ikram)), says: soz ? [{ seat, say: 'selam', no: 1, ageMs: Number(soz) }] : [] }} initialRematch={rematch} initialGold={Number(altin)} />
}
