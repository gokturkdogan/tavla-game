'use client'

import type { ReactNode } from 'react'
import { lobi } from '@/i18n/messages/lobi'
import { matchPolicy } from '@/match-policy'
import type { Player } from '@/play/match-view'
import type { Failure } from '../api'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { ProfileButton } from '../profile-button'
import { Install } from '../pwa/install'
import { PushLink } from '../pwa/push'
import { Rules } from '../rules'
import { Screen } from '../screen'
import type { Account } from '../settings/settings-menu'
import { useSoundReady } from '../use-sound'
import styles from './lobby.module.css'
import { StatusText } from './status-text'

type Props = {
  player: Player
  gold: number
  account: Account
  /** Bildirim zili. */
  bell: ReactNode
  /** Gelen maç daveti. */
  banner?: ReactNode
  /** Günlük sandık ve seri. */
  daily?: ReactNode
  /** Telefon bildirimi için sunucunun açık anahtarı. Yoksa bildirim önerilmez. */
  pushKey?: string | null
  failure?: Failure | null
  busy?: boolean
  /** Verilirse oyuncunun süren maçı vardır ve tek eylem ona dönmektir. */
  onReturn?: () => void
  onQuickMatch: () => void
  /** Bilgisayara karşı antrenman. */
  onPractice: () => void
  onPlayFriend: () => void
  onOpenProfile: () => void
}

export function LobbyScreen({ player, gold, account, bell, banner, daily, pushKey = null, failure = null, busy = false, onReturn, onQuickMatch, onPractice, onPlayFriend, onOpenProfile }: Props) {
  const t = useText(lobi)
  useSoundReady()
  return (
    <Screen
      title={t(onReturn ? 'macBaslik' : 'baslik')}
      text={<StatusText failure={failure}>{onReturn ? t('macMetin') : t('kural', { sayi: matchPolicy.turnSeconds })}</StatusText>}
      account={account}
      banner={banner}
      profile={<>{bell}{daily}<ProfileButton player={player} gold={gold} onClick={onOpenProfile} /></>}
    >
      {onReturn ? <Button tone="ana" onClick={onReturn}>{t('macaDon')}</Button> : (
        <>
          <Button tone="ana" disabled={busy} onClick={onQuickMatch}>{t('hemenOyna')}</Button>
          <Button tone="ikincil" disabled={busy} onClick={onPractice}>{t('antrenman')}</Button>
          <Button tone="ikincil" disabled={busy} onClick={onPlayFriend}>{t('arkadasinlaOyna')}</Button>
        </>
      )}
      <div className={styles.links}>
        <Rules className={styles.quiet} />
        <Install className={styles.quiet} />
        <PushLink pushKey={pushKey} className={styles.quiet} />
      </div>
    </Screen>
  )
}
