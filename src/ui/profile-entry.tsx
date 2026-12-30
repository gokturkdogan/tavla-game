'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ownAvatars } from '@/avatars'
import type { FriendBook } from '@/friends'
import type { SeatedPlayer } from '@/play/match-view'
import type { ProfileTab } from '@/profile-tabs'
import type { ItemId, Purchase, Ranking, Wallet } from '@/shop'
import { AlertBell } from './alerts/alert-bell'
import { call, signedOut } from './api'
import { MatchHistory } from './match-history'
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
  const actions = useProfileActions(({ name, avatar }) => {
    setPlayer(now => ({ ...now, name, avatar }))
    router.refresh()
  })

  function leaveForLogin() {
    endSession()
    router.refresh()
  }
  const { take: takeBook, seen, ...friends } = useFriends(book, live, leaveForLogin)

  async function shop(method: 'POST' | 'PUT', body: Record<string, string>) {
    const { data: { look, gold: left }, failure } = await call<Purchase>(method, '/api/dukkan', body)
    if (signedOut(failure)) leaveForLogin()
    if (failure || !look || left === undefined) return failure ?? { key: 'beklenmeyen' as const }
    setPlayer(now => ({ ...now, ...look }))
    setGold(left)
    return null
  }

  return (
    <MyProfile
      account={{ ...actions, player, avatars: ownAvatars(owned) }}
      player={player}
      wallet={{ ...wallet, gold }}
      owned={owned}
      ranking={ranking}
      firstTab={firstTab}
      friends={<Friends {...friends} alerts={<PushSwitch pushKey={pushKey} />} />}
      requests={friends.book.received.length}
      bell={openFriends => <AlertBell alerts={friends.book.alerts} accept={friends.accept} remove={friends.remove} seen={seen} onOpenFriends={openFriends} />}
      history={<MatchHistory player={player} onBook={takeBook} />}
      onBack={() => router.push('/')}
      take={async item => {
        const failed = await shop('POST', { urun: item })
        if (!failed) setOwned(now => (now.includes(item) ? now : [...now, item]))
        return failed
      }}
      wear={(kind, item) => shop('PUT', { yer: kind, urun: item ?? '' })}
    />
  )
}
