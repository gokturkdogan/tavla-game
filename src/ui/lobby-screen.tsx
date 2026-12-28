'use client'

import type { AvatarId } from '@/avatars'
import { lobi } from '@/i18n/messages/lobi'
import { profil } from '@/i18n/messages/profil'
import { Avatar } from './avatar'
import { Button } from './button'
import styles from './lobby-screen.module.css'
import { useText } from './locale-provider'
import { Screen } from './screen'
import { useSoundReady } from './use-sound'

type Props = {
  player: { name: string; avatar: AvatarId }
  turnSeconds: number
  onQuickMatch: () => void
  onPlayFriend: () => void
  onOpenProfile: () => void
}

export function LobbyScreen({ player, turnSeconds, onQuickMatch, onPlayFriend, onOpenProfile }: Props) {
  const t = useText(lobi)
  const profile = useText(profil)
  useSoundReady()
  return (
    <Screen
      title={t('baslik')}
      text={t('kural', { sayi: turnSeconds })}
      profile={
        <button type="button" className={styles.profile} aria-label={profile('ac', { ad: player.name })} onClick={onOpenProfile}>
          <span className={styles.name}>{player.name}</span>
          <Avatar id={player.avatar} name="" size={44} />
        </button>
      }
    >
      <Button tone="ana" onClick={onQuickMatch}>{t('hemenOyna')}</Button>
      <Button tone="ikincil" onClick={onPlayFriend}>{t('arkadasinlaOyna')}</Button>
    </Screen>
  )
}
