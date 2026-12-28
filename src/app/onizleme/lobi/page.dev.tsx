'use client'

import { LobbyScreen } from '@/ui/lobby-screen'

const nothing = () => {}

/** Yalnız geliştirmede açılan lobi yerleşimi. Eşleşme ve davet faz 11'de bağlanır. */
export default function LobbyPreview() {
  return (
    <LobbyScreen
      player={{ name: 'Işıl Щукина', avatar: 'tilki' }}
      turnSeconds={90}
      onQuickMatch={nothing}
      onPlayFriend={nothing}
      onOpenProfile={nothing}
    />
  )
}
