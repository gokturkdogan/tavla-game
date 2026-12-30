'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ownAvatars } from '@/avatars'
import type { FriendBook } from '@/friends'
import type { Place, Player, SeatedPlayer } from '@/play/match-view'
import type { ProfileTab } from '@/profile-tabs'
import type { ItemId, Purchase, Ranking, Wallet } from '@/shop'
import { AlertBell } from './alerts/alert-bell'
import { InviteBanner } from './alerts/invite-banner'
import { call, signedOut, type Failure } from './api'
import { MatchHistory } from './match-history'
import { PlayerSheet } from './match/player-sheet'
import { playerSource } from './match/player-source'
import type { ProfileStart } from './profile-form'
import { ProfileScreen } from './profile-screen'
import { Friends } from './profile/friends'
import { MyProfile } from './profile/my-profile'
import { useFriends } from './profile/use-friends'
import { PushSwitch } from './pwa/push'
import { endSession } from './session-notes'
import { useProfileActions } from './use-profile-actions'

/** Üye ilk kez ad seçer ve aynı adreste kalır. */
export function ProfileEntry({ initial }: { initial: ProfileStart }) {
  const router = useRouter()
  return <ProfileScreen initial={initial} {...useProfileActions(() => router.refresh())} />
}

type Mine = { player: SeatedPlayer; wallet: Wallet; owned: readonly ItemId[]; ranking: Ranking; book: FriendBook; live: boolean; pushKey: string | null; firstTab: ProfileTab }

/** Profilim sayfasını sunucuya bağlar. Altın ve görünüş satın alma yanıtından gelir, sayfa yeniden okunmaz. */
export function MyProfileEntry({ player: initial, wallet, owned: bought, ranking, book, live, pushKey, firstTab }: Mine) {
  const router = useRouter()
  const [player, setPlayer] = useState(initial)
  const [gold, setGold] = useState(wallet.gold)
  const [owned, setOwned] = useState(bought)
  /** Listelerden veya zilden profili açılan oyuncu. */
  const [opened, setOpened] = useState<Player | null>(null)
  const actions = useProfileActions(({ name, avatar }) => {
    setPlayer(now => ({ ...now, name, avatar }))
    router.refresh()
  })

  function leaveForLogin() {
    endSession()
    router.refresh()
  }
  const enter = (id: string) => router.push(`/mac/${id}`)
  const { take: takeBook, seen, answerInvite, ...friends } = useFriends(book, { live, onSignedOut: leaveForLogin, onMatch: enter })

  /** Yanıt lobide beklenir. Karşı tarafın daveti zaten bekliyorsa maç hemen başlar. */
  async function invite(name: string): Promise<Failure | null> {
    const { data: { place }, failure } = await call<{ place: Place }>('POST', '/api/lobby/invite', { ad: name })
    if (signedOut(failure)) leaveForLogin()
    if (failure || !place) return failure ?? { key: 'beklenmeyen' }
    if (place.kind === 'match') enter(place.id)
    else router.push('/')
    return null
  }

  async function shop(method: 'POST' | 'PUT', body: Record<string, string>) {
    const { data: { look, gold: left }, failure } = await call<Purchase>(method, '/api/dukkan', body)
    if (signedOut(failure)) leaveForLogin()
    if (failure || !look || left === undefined) return failure ?? { key: 'beklenmeyen' as const }
    setPlayer(now => ({ ...now, ...look }))
    setGold(left)
    return null
  }

  return (
    <>
      <MyProfile
        account={{ ...actions, player, avatars: ownAvatars(owned) }}
        player={player}
        wallet={{ ...wallet, gold }}
        owned={owned}
        ranking={ranking}
        firstTab={firstTab}
        friends={<Friends {...friends} invite={invite} onOpen={setOpened} alerts={<PushSwitch pushKey={pushKey} />} />}
        requests={friends.book.received.length}
        bell={openFriends => <AlertBell alerts={friends.book.alerts} accept={friends.accept} remove={friends.remove} answerInvite={answerInvite} seen={seen} onOpen={setOpened} onOpenFriends={openFriends} />}
        banner={<InviteBanner alerts={friends.book.alerts} answer={answerInvite} />}
        onOpen={setOpened}
        history={<MatchHistory onOpen={setOpened} />}
        onBack={() => router.push('/')}
        take={async item => {
          const failed = await shop('POST', { urun: item })
          if (!failed) setOwned(now => (now.includes(item) ? now : [...now, item]))
          return failed
        }}
        wear={(kind, item) => shop('PUT', { yer: kind, urun: item ?? '' })}
      />
      {opened && (
        <PlayerSheet
          key={opened.name}
          player={opened}
          own={opened.name === player.name}
          source={playerSource(opened.name, leaveForLogin, takeBook)}
          invite={() => invite(opened.name)}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  )
}
