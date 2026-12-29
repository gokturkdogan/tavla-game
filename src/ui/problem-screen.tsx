'use client'

import { usePathname, useRouter } from 'next/navigation'
import { sayfa } from '@/i18n/messages/sayfa'
import { Button } from './button'
import { useText } from './locale-provider'
import { Screen } from './screen'

/** Olmayan adres. */
export function MissingScreen() {
  const t = useText(sayfa)
  const router = useRouter()
  return (
    <Screen title={t('yok')} text={t('yokMetin')}>
      <Button tone="ana" onClick={() => router.push('/')}>{t('basaDon')}</Button>
    </Screen>
  )
}

/** Sunucu sayfayı üretemedi. Hatanın kendisi oyuncuya gösterilmez. */
export function ErrorScreen({ retry }: { retry: () => void }) {
  const t = useText(sayfa)
  const router = useRouter()
  const home = usePathname() === '/'
  return (
    <Screen title={t('acilmadi')} text={t('acilmadiMetin')}>
      <Button tone="ana" onClick={retry}>{t('tekrarDene')}</Button>
      {!home && <Button tone="ikincil" onClick={() => router.push('/')}>{t('basaDon')}</Button>}
    </Screen>
  )
}
