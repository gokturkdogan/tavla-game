'use client'

import { useState, type ReactNode } from 'react'
import { freeAvatarIds, specialAvatarIds } from '@/avatars'
import { odul } from '@/i18n/messages/odul'
import { profil } from '@/i18n/messages/profil'
import type { SeatedPlayer } from '@/play/match-view'
import type { ItemId, Ranking, Wallet } from '@/shop'
import { BackButton } from '../back-button'
import { useText } from '../locale-provider'
import { ProfileForm, type ProfileActions } from '../profile-screen'
import { Screen } from '../screen'
import { SoundMenu } from '../sound-menu'
import { useSoundReady } from '../use-sound'
import styles from './my-profile.module.css'
import { RankingList } from './ranking'
import { Shop, type ShopActions } from './shop'
import { Tabs } from './tabs'
import { WalletCard } from './wallet-card'

const tabs = ['dukkan', 'siralama', 'maclar', 'ayarlar'] as const
export type ProfileTab = (typeof tabs)[number]
type Props = ProfileActions & ShopActions & {
  player: SeatedPlayer
  wallet: Wallet
  owned: readonly ItemId[]
  ranking: Ranking
  onBack: () => void
  firstTab?: ProfileTab
  /** Biten maçlar. */
  history: ReactNode
}

/** Profilim: üstte görünüş ve birikim, altında dükkân, sıralama, maçlar ve ayarlar. */
export function MyProfile({ player, wallet, owned, ranking, onBack, firstTab = 'dukkan', history, save, signOut, take, wear }: Props) {
  const t = useText(odul)
  const p = useText(profil)
  const [tab, setTab] = useState<ProfileTab>(firstTab)
  useSoundReady()
  const rank = (ranking.own ?? ranking.top.find(({ own }) => own))?.rank ?? null
  return (
    <Screen title={p('duzenleBaslik')} picture={false} back={<BackButton label={p('geri')} onClick={onBack} />} profile={<SoundMenu />}>
      <WalletCard player={player} wallet={wallet} rank={rank} />
      <Tabs label={t('bolumler')} tabs={tabs.map(id => ({ id, title: t(id) }))} open={tab} onOpen={setTab}>
        {tab === 'dukkan' && <Shop player={player} gold={wallet.gold} owned={owned} take={take} wear={wear} />}
        {tab === 'siralama' && <RankingList ranking={ranking} />}
        {tab === 'maclar' && history}
        {tab === 'ayarlar' && (
          <div className={styles.settings}>
            <p>{p('kurAciklama')}</p>
            <ProfileForm initial={player} avatars={[...freeAvatarIds, ...specialAvatarIds.filter(id => owned.includes(id))]} submitText={p('kaydet')} save={save} signOut={signOut} />
          </div>
        )}
      </Tabs>
    </Screen>
  )
}
