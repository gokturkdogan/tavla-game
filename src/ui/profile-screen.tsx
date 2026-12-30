'use client'

import { freeAvatarIds } from '@/avatars'
import { profil } from '@/i18n/messages/profil'
import { useText } from './locale-provider'
import { ProfileForm, type ProfileActions, type ProfileStart } from './profile-form'
import { Screen } from './screen'
import { useSoundReady } from './use-sound'

/** İlk kurulum. Üye ad ve avatar seçmeden lobiye geçmez. */
export function ProfileScreen({ initial, ...actions }: ProfileActions & { initial: ProfileStart }) {
  const t = useText(profil)
  useSoundReady()
  return (
    <Screen title={t('kurBaslik')} text={t('kurAciklama')} picture={false}>
      <ProfileForm {...actions} initial={initial} avatars={freeAvatarIds} submitText={t('devam')} />
    </Screen>
  )
}
