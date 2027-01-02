'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import type { Dice, GameState } from '@/game'
import { chooseTurn, type BotLevel } from '@/play/bot'
import { turnOwner, useLocalMatch } from './use-local-match'

/** Antrenmanda oyuncu hep beyazdır. */
export const PLAYER = 'A'
export const BOT = 'B'

/** Bilgisayarın zarını atmadan ve hamlesini oynamadan önceki durağı. */
const THINK_MS = 700
/** Pas ve açılış yazısı bu kadar okunur. */
const READ_MS = 1_400

/** İlk elin başladığı durum ve sıradaki zarlar. Yalnız önizleme boş olmayan `script` verir. */
export type Rehearsal = { readonly start: GameState; readonly script: readonly Dice[] }

/**
 * Bilgisayara karşı yerel el. Sunucuya gitmez, puan ve altın yazılmaz. Bilgisayar sırasını ancak zarlar durup
 * pullar inince kullanır, `onSettled` bunu bildirir. Böylece hareketler üst üste binmez.
 */
export function usePractice(level: BotLevel, { start, script }: Rehearsal) {
  const match = useLocalMatch(start, script, 0)
  const { state, roll, notice } = match
  const [settled, setSettled] = useState<GameState | null>(null)
  const due = settled === state && turnOwner(state) === BOT
  const opened = state.phase === 'move' && roll !== null && roll.colors[0] !== roll.colors[1]
  const pause = notice === 'pas' || opened ? READ_MS : THINK_MS

  const play = useEffectEvent(() => {
    if (state.phase === 'move') match.onSubmit(chooseTurn(state.board, BOT, state.dice, level, Math.random))
    else match.onRoll()
  })
  useEffect(() => {
    if (!due) return
    const timer = setTimeout(() => play(), pause)
    return () => clearTimeout(timer)
  }, [due, state, pause])

  return { ...match, onSettled: () => setSettled(state) }
}
