'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { AvatarId } from '@/avatars'
import type { Player } from '@/play/match-view'
import type { ItemId, Purchase, Ranking, Wallet } from '@/shop'
import { call, send, signedOut } from './api'
import { MatchHistory } from './match-history'
import { ProfileScreen, type ProfileActions } from './profile-screen'
import { MyProfile } from './profile/my-profile'
import { endSession } from './session-notes'
import { clearTabStores } from './tab-store'

function useProfileActions(onSaved: () => void): ProfileActions {
  return {
    async save({ name, avatar, locale }) {
      const failed = await send('PUT', '/api/profil', { ad: name, avatar, dil: locale })
      if (!failed) onSaved()
      return failed
    },
    async signOut() {
      const failed = await send('DELETE', '/api/oturum')
      if (failed) return failed
      // Sayfa baştan açılır, önceki oyuncunun bellekteki ekranları da gider.
      clearTabStores()
      location.replace('/')
      return null
    },
  }
}

/** Üye ilk kez ad seçer ve aynı adreste kalır. */
export function ProfileEntry({ initial }: { initial: { name: string; avatar: AvatarId } }) {
  const router = useRouter()
  return <ProfileScreen initial={initial} {...useProfileActions(() => router.refresh())} />
}

type Mine = { player: Player; wallet: Wallet; owned: readonly ItemId[]; ranking: Ranking }

/** Profilim sayfasını sunucuya bağlar. Altın ve görünüş satın alma yanıtından gelir, sayfa yeniden okunmaz. */
export function MyProfileEntry({ player: initial, wallet, owned: bought, ranking }: Mine) {
  const router = useRouter()
  const [player, setPlayer] = useState(initial)
  const [gold, setGold] = useState(wallet.gold)
  const [owned, setOwned] = useState(bought)
  const actions = useProfileActions(() => {
    router.replace('/')
    router.refresh()
  })

  async function shop(method: 'POST' | 'PUT', body: Record<string, string>) {
    const { data: { look, gold: left }, failure } = await call<Purchase>(method, '/api/dukkan', body)
    if (signedOut(failure)) {
      endSession()
      router.refresh()
    }
    if (failure || !look || left === undefined) return failure ?? { key: 'beklenmeyen' as const }
    setPlayer(now => ({ ...now, ...look }))
    setGold(left)
    return null
  }

  return (
    <MyProfile
      {...actions}
      player={player}
      wallet={{ ...wallet, gold }}
      owned={owned}
      ranking={ranking}
      history={<MatchHistory />}
      onBack={() => router.push('/')}
      take={async item => {
        const failed = await shop('POST', { urun: item })
        if (!failed) setOwned(now => (now.includes(item) ? now : [...now, item]))
        return failed
      }}
      wear={(frame, effect) => shop('PUT', { cerceve: frame ?? '', efekt: effect ?? '' })}
    />
  )
}
