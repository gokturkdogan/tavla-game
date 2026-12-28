'use client'

import { useRouter } from 'next/navigation'
import { brand } from '@/brand'
import { ortak } from '@/i18n/messages/ortak'
import { useText } from './locale-provider'
import { ProfileButton, type Player } from './profile-button'
import { Screen } from './screen'

/** Üyenin geçici açılışı. Eşleşme çalışır hale gelince yerini lobi alır. */
export function HomeScreen({ player }: { player: Player }) {
  const t = useText(ortak)
  const router = useRouter()
  return (
    <Screen
      title={brand.name}
      text={<>{t('slogan')}<br />{t('hazirlaniyor')}</>}
      profile={<ProfileButton player={player} onClick={() => router.push('/profil')} />}
    />
  )
}
