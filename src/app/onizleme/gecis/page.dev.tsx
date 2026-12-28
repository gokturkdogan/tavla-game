'use client'

import { useState } from 'react'
import { initialState } from '@/game'
import { matchPolicy } from '@/match-policy'
import { LobbyScreen } from '@/ui/lobby-screen'
import { LocalMatch } from '../oyun/local-match'

const nothing = () => {}
const players = { A: { name: 'Işıl Щукина', avatar: 'tilki' }, B: { name: 'Kaptan Барбаросса', avatar: 'kaptan' } } as const

/** Yalnız geliştirmede açılan lobiden maça geçiş. Gerçek eşleşme faz 11'de aynı iki ekranı bağlar. */
export default function TransitionPreview() {
  const [found, setFound] = useState(false)
  if (found) return <LocalMatch start={initialState} script={[]} delay={0} initialSeat="A" players={players} />
  return <LobbyScreen player={players.A} turnSeconds={matchPolicy.turnSeconds} onQuickMatch={() => setFound(true)} onPlayFriend={nothing} onOpenProfile={nothing} />
}
