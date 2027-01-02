'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useState } from 'react'
import type { AvatarId } from '@/avatars'
import type { Daily, Opened } from '@/daily'
import type { Alert } from '@/friends'
import type { Place, Player } from '@/play/match-view'
import { AlertBell } from '../alerts/alert-bell'
import { InviteBanner } from '../alerts/invite-banner'
import { call, send, signedOut, type Failure } from '../api'
import { DailyChest } from '../daily/daily-chest'
import { PlayerSheet } from '../match/player-sheet'
import { playerSource } from '../match/player-source'
import { endSession, justSignedIn } from '../session-notes'
import { useProfileActions } from '../use-profile-actions'
import { FriendScreen, InviteScreen } from './friend-screens'
import { LobbyScreen } from './lobby-screen'
import { inviteCode, useRoomCode } from './stores'
import { useLobby } from './use-lobby'
import { InvitedScreen, OpeningScreen, QueueScreen, RoomScreen } from './wait-screens'

const friendsPath = '/profil?bolum=arkadaslar'

/** Lobi ve davet sayfası. Hangi ekranın görüneceğini oyuncunun sunucudaki yeri belirler, `friend` yalnız boştaki ekranı değiştirir. */
export function LobbyEntry({ player, avatars, gold, daily, place: initial, alerts, live, pushKey, friend = false }: { player: Player; avatars: readonly AvatarId[]; gold: number; daily: Daily; place: Place; alerts: readonly Alert[]; live: boolean; pushKey: string | null; friend?: boolean }) {
  const router = useRouter()
  const { place, bell, failure, busy, entering, ...lobby } = useLobby(initial, alerts, live)
  const actions = useProfileActions(() => router.refresh())
  const invite = inviteCode.useValue()
  const roomCode = useRoomCode(place.kind === 'room' ? place.id : '')
  /** Zilden profili açılan oyuncu. */
  const [opened, setOpened] = useState<Player | null>(null)
  // Süren maçı olan oyuncu daveti kabul edemez, davetler yalnız zilde durur.
  const banner = place.kind !== 'match' && <InviteBanner alerts={bell.alerts} answer={bell.answerInvite} />
  const shared = { failure, busy, banner }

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

  /** Oturum bitmişse sayfa yenilenir, giriş ekranı gelir. */
  function leaveForLogin() {
    endSession()
    router.refresh()
  }
  function checked(failed: Failure | null) {
    if (signedOut(failed)) leaveForLogin()
    return failed
  }

  async function invitePlayer({ name }: Player) {
    const failed = await lobby.invite(name)
    if (!failed) setOpened(null)
    return failed
  }

  if (entering) return <OpeningScreen />
  if (friend && invite && place.kind !== 'match') {
    return <InviteScreen {...shared} code={invite} onJoin={() => join(invite)} onDecline={() => { inviteCode.write(null); router.push('/') }} />
  }
  if (place.kind === 'queue') return <QueueScreen {...shared} waitedMs={place.waitedMs} onCancel={lobby.cancel} />
  if (place.kind === 'room' && place.guest) return <InvitedScreen {...shared} guest={place.guest} remainingMs={place.remainingMs} onCancel={lobby.cancel} />
  if (place.kind === 'room') return <RoomScreen {...shared} code={roomCode} remainingMs={place.remainingMs} onCancel={lobby.cancel} onRenew={lobby.openRoom} />
  if (friend && place.kind === 'idle') {
    return <FriendScreen {...shared} onFailure={lobby.fail} onCreate={lobby.openRoom} onJoin={join} onFriends={() => router.push(friendsPath)} onBack={() => router.push('/')} />
  }
  return (
    <>
      <LobbyScreen
        {...shared}
        player={player}
        gold={gold}
        account={{ ...actions, player, avatars }}
        bell={<AlertBell {...bell} onOpen={setOpened} onOpenFriends={() => router.push(friendsPath)} />}
        daily={<DailyChest
          daily={daily}
          player={player}
          greet={place.kind === 'idle' && !busy}
          claim={async () => {
            const result = await call<Opened>('POST', '/api/gunluk')
            checked(result.failure)
            return result
          }}
          wear={async item => checked(await send('POST', '/api/dukkan', { urun: item }))}
          onChange={() => router.refresh()}
        />}
        pushKey={pushKey}
        onReturn={place.kind === 'match' ? () => lobby.enter(place.id) : undefined}
        onQuickMatch={lobby.search}
        onPractice={() => router.push('/antrenman')}
        onPlayFriend={() => router.push('/davet')}
        onOpenProfile={() => router.push('/profil')}
      />
      {opened && (
        <PlayerSheet
          key={opened.name}
          player={opened}
          own={false}
          source={playerSource(opened.name, leaveForLogin)}
          invite={place.kind === 'idle' ? () => invitePlayer(opened) : undefined}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  )
}
