'use client'

import { brand } from '@/brand'
import { ortak } from '@/i18n/messages/ortak'
import { useText } from './locale-provider'
import { Screen } from './screen'

/** Yayındaki geçici açılış. Giriş ve lobi çalışır hale gelince yerini onlar alır. */
export function HomeScreen() {
  const t = useText(ortak)
  return (
    <Screen title={brand.name} text={<>{t('slogan')}<br />{t('hazirlaniyor')}</>} />
  )
}
