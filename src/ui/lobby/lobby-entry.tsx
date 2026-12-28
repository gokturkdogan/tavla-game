'use client'

import { useRouter } from 'next/navigation'
import type { Place } from '@/play/match-view'
import type { Player } from '../profile-button'
import { FriendScreen, InviteScreen } from './friend-screens'
import { LobbyScreen } from './lobby-screen'
import { inviteCode, useRoomCode } from './stores'
import { useLobby } from './use-lobby'
import { OpeningScreen, QueueScreen, RoomScreen } from './wait-screens'

/** Lobi ve davet sayfası. Hangi ekranın görüneceğini oyuncunun sunucudaki yeri belirler, `friend` yalnız boştaki ekranı değiştirir. */
export function LobbyEntry({ player, place: initial, live, friend = false }: { player: Player; place: Place; live: boolean; friend?: boolean }) {
  const router = useRouter()
  const { place, failure, busy, entering, ...lobby } = useLobby(initial, live)
  const invite = inviteCode.useValue()
  const roomCode = useRoomCode(place.kind === 'room' ? place.id : '')
  const shared = { failure, busy }

  async function join(code: string) {
    const failed = await lobby.join(code)
    // Kesin yanıt alan davet saklanmaz. Bağlantı veya sınır hatasında yeniden denenebilir.
    if (!failed || failed.key.startsWith('davet')) inviteCode.write(null)
  }

  if (entering) return <OpeningScreen />
  if (friend && invite && place.kind !== 'match') {
    return <InviteScreen {...shared} code={invite} onJoin={() => join(invite)} onDecline={() => { inviteCode.write(null); router.push('/') }} />
  }
  if (place.kind === 'queue') return <QueueScreen {...shared} waitedMs={place.waitedMs} onCancel={lobby.cancel} />
  if (place.kind === 'room') return <RoomScreen {...shared} code={roomCode} remainingMs={place.remainingMs} onCancel={lobby.cancel} onRenew={lobby.openRoom} />
  if (friend && place.kind === 'idle') {
    return <FriendScreen {...shared} onFailure={lobby.fail} onCreate={lobby.openRoom} onJoin={join} onBack={() => router.push('/')} />
  }
  return (
    <LobbyScreen
      {...shared}
      player={player}
      onReturn={place.kind === 'match' ? () => lobby.enter(place.id) : undefined}
      onQuickMatch={lobby.search}
      onPlayFriend={() => router.push('/davet')}
      onOpenProfile={() => router.push('/profil')}
    />
  )
}
