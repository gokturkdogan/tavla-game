'use client'

import { useState } from 'react'
import { freeAvatarIds } from '@/avatars'
import { initialState } from '@/game'
import { plainSets } from '@/shop'
import { LobbyScreen } from '@/ui/lobby/lobby-screen'
import { LocalMatch } from '../oyun/local-match'

const nothing = () => {}
const account = { save: async () => null, signOut: async () => null, avatars: freeAvatarIds }
const players = { A: { name: 'Işıl Щукина', avatar: 'tilki', frame: null, effect: null, ...plainSets }, B: { name: 'Kaptan Барбаросса', avatar: 'kaptan', frame: null, effect: null, ...plainSets } } as const

/** Yalnız geliştirmede açılan lobiden maça geçiş. Gerçek eşleşme aynı iki ekranı sunucuyla bağlar. */
export default function TransitionPreview() {
  const [found, setFound] = useState(false)
  if (found) return <LocalMatch start={initialState} script={[]} delay={0} initialSeat="A" players={players} />
  return <LobbyScreen player={players.A} gold={0} account={{ ...account, player: players.A }} bell={null} onQuickMatch={() => setFound(true)} onPractice={nothing} onPlayFriend={nothing} onOpenProfile={nothing} />
}
