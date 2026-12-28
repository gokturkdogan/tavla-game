'use client'

import { lobi } from '@/i18n/messages/lobi'
import { Button } from './button'
import { useText } from './locale-provider'
import { ProfileButton, type Player } from './profile-button'
import { Screen } from './screen'
import { useSoundReady } from './use-sound'

type Props = {
  player: Player
  turnSeconds: number
  onQuickMatch: () => void
  onPlayFriend: () => void
  onOpenProfile: () => void
}

export function LobbyScreen({ player, turnSeconds, onQuickMatch, onPlayFriend, onOpenProfile }: Props) {
  const t = useText(lobi)
  useSoundReady()
  return (
    <Screen title={t('baslik')} text={t('kural', { sayi: turnSeconds })} profile={<ProfileButton player={player} onClick={onOpenProfile} />}>
      <Button tone="ana" onClick={onQuickMatch}>{t('hemenOyna')}</Button>
      <Button tone="ikincil" onClick={onPlayFriend}>{t('arkadasinlaOyna')}</Button>
    </Screen>
  )
}
