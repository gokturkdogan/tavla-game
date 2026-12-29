'use client'

import { use, useState, type ReactNode } from 'react'
import type { Failure } from '@/ui/api'
import { FriendScreen, InviteScreen } from '@/ui/lobby/friend-screens'
import { LobbyScreen } from '@/ui/lobby/lobby-screen'
import { OpeningScreen, QueueScreen, RoomScreen } from '@/ui/lobby/wait-screens'

const nothing = () => {}
const lobby = { player: { name: 'Işıl Щукина', avatar: 'hayalet', frame: 'cerceve-neon', effect: 'isim-pembe' }, gold: 12_345, onQuickMatch: nothing, onPlayFriend: nothing, onOpenProfile: nothing } as const

/** Yalnız geliştirmede açılan lobi ekranları, sunucusuz. Örnek: /onizleme/lobi?ekran=oda&hata=baglanti */
export default function LobbyPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { ekran = 'lobi', hata } = use(searchParams)
  const [failure, setFailure] = useState(hata ? { key: hata } as Failure : null)
  const screens: Record<string, ReactNode> = {
    lobi: <LobbyScreen {...lobby} failure={failure} />,
    mac: <LobbyScreen {...lobby} failure={failure} onReturn={nothing} />,
    arama: <QueueScreen waitedMs={72_000} failure={failure} onCancel={nothing} />,
    oda: <RoomScreen code="K7MX3PAT" remainingMs={600_000} failure={failure} onCancel={nothing} onRenew={nothing} />,
    kodsuz: <RoomScreen code={null} remainingMs={600_000} failure={failure} onCancel={nothing} onRenew={nothing} />,
    arkadas: <FriendScreen failure={failure} onFailure={setFailure} onCreate={nothing} onJoin={nothing} onBack={nothing} />,
    davet: <InviteScreen code="K7MX3PAT" failure={failure} onJoin={nothing} onDecline={nothing} />,
    aciliyor: <OpeningScreen />,
  }
  return screens[ekran]
}
