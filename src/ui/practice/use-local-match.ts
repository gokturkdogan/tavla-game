'use client'

import { useEffect, useState } from 'react'
import { applyAction, initialState, type Action, type Board, type Color, type Dice, type Die, type GameState, type Step } from '@/game'
import { pathOf } from '@/play/playback'
import type { Roll } from '@/scene/dice'

/** `thrown` şimdiye kadarki atış sayısıdır, yeni elde de artmayı sürdürür. `path` son hamlenin ara tahtalarıdır. */
type Local = { state: GameState; path?: readonly Board[]; roll: Roll | null; notice: 'esit' | 'pas' | null; thrown: number }

function randomDie(): Die {
  const bytes = new Uint8Array(1)
  // 252'den büyükleri atılır, altı yüzün olasılığı eşit kalır.
  do crypto.getRandomValues(bytes)
  while (bytes[0]! >= 252)
  return (bytes[0]! % 6 + 1) as Die
}

/**
 * Aynı cihazda iki kişilik yerel el. Kuralları motor uygular, dış servis yoktur.
 * `script` sıradaki zarları belirler, bitince rastgele atılır. `delay` sunucu bekleyişini taklit eder.
 */
export function useLocalMatch(start: GameState, script: readonly Dice[], delay: number) {
  const [{ state, path, roll, notice, thrown }, setLocal] = useState<Local>({ state: start, roll: null, notice: null, thrown: 0 })
  const [waiting, setWaiting] = useState(false)
  const [id] = useState(() => `yerel ${Math.random()}`)

  const act = (action: Action, next: Roll | null) => {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`Yerel el eylemi reddetti: ${result.error.code}`)
    const tied = action.type === 'opening' && result.state.phase === 'opening'
    setLocal({ state: result.state, ...pathOf(state, action), roll: next, notice: tied ? 'esit' : result.passed ? 'pas' : null, thrown: next?.id ?? thrown })
  }

  const throwDice = () => {
    const id = thrown + 1
    const dice = script[id - 1] ?? [randomDie(), randomDie()]
    if (state.phase === 'opening') act({ type: 'opening', dice: { A: dice[0], B: dice[1] } }, { id, dice, colors: ['A', 'B'] })
    else if (state.phase === 'roll') act({ type: 'roll', player: state.player, dice }, { id, dice, colors: [state.player, state.player] })
  }

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => {
      setWaiting(false)
      throwDice()
    }, delay)
    return () => clearTimeout(timer)
    // Bekleme sırasında durum değişemez, düğmeler kapalıdır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting])

  return {
    id, state, route: path, roll, notice, waiting,
    onRoll: () => (delay > 0 ? setWaiting(true) : throwDice()),
    onSubmit: (steps: readonly Step[]) => { if (state.phase === 'move') act({ type: 'turn', player: state.player, steps }, roll) },
    onRestart: () => setLocal({ state: initialState, roll: null, notice: null, thrown }),
  }
}

export const turnOwner = (state: GameState): Color | null =>
  state.phase === 'roll' || state.phase === 'move' ? state.player : null
