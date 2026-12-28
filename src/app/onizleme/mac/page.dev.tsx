'use client'

import { use } from 'react'
import { initialBoard } from '@/game'
import type { MatchView, Rematch } from '@/play/match-view'
import { OnlineMatch } from '@/ui/match/online-match'

const players = { A: { name: 'Işıl Щукина', avatar: 'tilki' }, B: { name: 'Kaptan Барбаросса', avatar: 'kaptan' } } as const
const match: MatchView = {
  id: 'onizleme', revision: 4, seat: 'A', players, ending: null, remainingMs: 60_000,
  state: { phase: 'roll', board: initialBoard, player: 'A' },
  last: { type: 'turn', player: 'B', steps: [] },
  roll: { id: 3, dice: [5, 3], colors: ['B', 'B'] },
}
const states: Record<string, Partial<MatchView>> = {
  sira: {},
  rakip: { state: { phase: 'roll', board: initialBoard, player: 'B' }, last: { type: 'turn', player: 'A', steps: [] } },
  hamle: { state: { phase: 'move', board: initialBoard, player: 'A', dice: [3, 1] }, last: { type: 'roll', player: 'A', dice: [3, 1] }, roll: { id: 4, dice: [3, 1], colors: ['A', 'A'] } },
  sure: { ending: { winner: 'A', kind: 'mars', points: 2, reason: 'timeout' }, remainingMs: null },
  teslim: { ending: { winner: 'B', kind: 'normal', points: 1, reason: 'resign' }, remainingMs: null },
}

/** Yalnız geliştirmede açılan çevrimiçi maç ekranı. Sunucu yoktur, testler yanıtları kendisi verir. Örnek: /onizleme/mac?durum=sure&rakip=accepted */
export default function MatchPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { durum = 'sira', rakip } = use(searchParams)
  const rematch = rakip ? { accepted: false, rival: rakip as Rematch['rival'], matchId: null } : null
  return <OnlineMatch live={false} initial={{ ...match, ...states[durum] }} initialRematch={rematch} />
}
