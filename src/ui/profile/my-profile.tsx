'use client'

import { useState, type ReactNode } from 'react'
import { arkadas } from '@/i18n/messages/arkadas'
import { odul } from '@/i18n/messages/odul'
import { profil } from '@/i18n/messages/profil'
import type { Player, SeatedPlayer } from '@/play/match-view'
import { profileTabs, type ProfileTab } from '@/profile-tabs'
import type { ItemId, Ranking, Wallet } from '@/shop'
import { BackButton } from '../back-button'
import { useText } from '../locale-provider'
import { Screen } from '../screen'
import type { Account } from '../settings/settings-menu'
import { useSoundReady } from '../use-sound'
import { RankingList } from './ranking'
import { Shop, type ShopActions } from './shop'
import { Tabs } from './tabs'
import { WalletCard } from './wallet-card'

type Props = ShopActions & {
  account: Account
  player: SeatedPlayer
  wallet: Wallet
  owned: readonly ItemId[]
  ranking: Ranking
  onBack: () => void
  firstTab?: ProfileTab
  /** Biten maçlar. */
  history: ReactNode
  /** Arkadaş listesi ve istekler. */
  friends: ReactNode
  /** Yanıt bekleyen istek sayısı, sekmede yazar. */
  requests: number
  /** Bildirim zili. Panelden Arkadaşlarım bölümüne geçilir. */
  bell: (openFriends: () => void) => ReactNode
  /** Gelen maç daveti. */
  banner?: ReactNode
  /** Sıralamadaki oyuncunun profilini açar. */
  onOpen: (player: Player) => void
}

/** Profilim: üstte görünüş ve birikim, altında dükkân, arkadaşlar, sıralama ve maçlar. Ad ve avatar üstteki ayar panelinde değişir. */
export function MyProfile({ account, player, wallet, owned, ranking, onBack, firstTab = 'dukkan', history, friends, requests, bell, banner, onOpen, take, wear }: Props) {
  const t = useText(odul)
  const p = useText(profil)
  const f = useText(arkadas)
  const [tab, setTab] = useState<ProfileTab>(firstTab)
  useSoundReady()
  const badge = requests > 0 ? { count: requests, label: f('rozet', { sayi: requests }) } : undefined
  const rank = (ranking.own ?? ranking.top.find(({ own }) => own))?.rank ?? null
  return (
    <Screen title={p('duzenleBaslik')} picture={false} back={<BackButton label={p('geri')} onClick={onBack} />} account={account} profile={bell(() => setTab('arkadaslar'))} banner={banner}>
      <WalletCard player={player} wallet={wallet} rank={rank} />
      <Tabs label={t('bolumler')} tabs={profileTabs.map(id => ({ id, title: t(id), badge: id === 'arkadaslar' ? badge : undefined }))} open={tab} onOpen={setTab}>
        {tab === 'dukkan' && <Shop player={player} gold={wallet.gold} owned={owned} take={take} wear={wear} />}
        {tab === 'arkadaslar' && friends}
        {tab === 'siralama' && <RankingList ranking={ranking} onOpen={onOpen} />}
        {tab === 'maclar' && history}
      </Tabs>
    </Screen>
  )
}
