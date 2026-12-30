'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'
import type { AvatarId } from '@/avatars'
import type { Alert } from '@/friends'
import type { Place, Player } from '@/play/match-view'
import { AlertBell } from '../alerts/alert-bell'
import { justSignedIn } from '../session-notes'
import { useProfileActions } from '../use-profile-actions'
import { FriendScreen, InviteScreen } from './friend-screens'
import { LobbyScreen } from './lobby-screen'
import { inviteCode, useRoomCode } from './stores'
import { useLobby } from './use-lobby'
import { OpeningScreen, QueueScreen, RoomScreen } from './wait-screens'

/** Lobi ve davet sayfası. Hangi ekranın görüneceğini oyuncunun sunucudaki yeri belirler, `friend` yalnız boştaki ekranı değiştirir. */
export function LobbyEntry({ player, avatars, gold, place: initial, alerts, live, pushKey, friend = false }: { player: Player; avatars: readonly AvatarId[]; gold: number; place: Place; alerts: readonly Alert[]; live: boolean; pushKey: string | null; friend?: boolean }) {
  const router = useRouter()
  const { place, bell, failure, busy, entering, ...lobby } = useLobby(initial, alerts, live)
  const actions = useProfileActions(() => router.refresh())
  const invite = inviteCode.useValue()
  const roomCode = useRoomCode(place.kind === 'room' ? place.id : '')
  const shared = { failure, busy }

  // Giriş biter bitmez süren maça dönülür. Lobiye kendi isteğiyle gelen oyuncu yerinde kalır.
  const arrive = useEffectEvent(() => {
    const fresh = justSignedIn.read() !== null
    justSignedIn.write(null)
    if (fresh && initial.kind === 'match') lobby.enter(initial.id)
  })
  useEffect(() => arrive(), [])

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
      gold={gold}
      account={{ ...actions, player, avatars }}
      bell={<AlertBell {...bell} onOpenFriends={() => router.push('/profil?bolum=arkadaslar')} />}
      pushKey={pushKey}
      onReturn={place.kind === 'match' ? () => lobby.enter(place.id) : undefined}
      onQuickMatch={lobby.search}
      onPlayFriend={() => router.push('/davet')}
      onOpenProfile={() => router.push('/profil')}
    />
  )
}
