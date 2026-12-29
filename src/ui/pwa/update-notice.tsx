'use client'

import { useEffect } from 'react'
import { pwa } from '@/i18n/messages/pwa'
import { useText } from '../locale-provider'
import styles from './pwa.module.css'
import { applyUpdate, checkForUpdate, useUpdateReady } from './worker-client'

/** Yalnız süren el olmayan ekranlara konur. Oyuncu istemeden hiçbir şey yenilenmez. */
export function UpdateNotice({ floating = false }: { floating?: boolean }) {
  const t = useText(pwa)
  const ready = useUpdateReady()
  useEffect(() => checkForUpdate(), [])
  if (!ready) return null
  return (
    <aside className={styles.update} data-ustte={floating}>
      <span role="status">{t('yeniSurum')}</span>
      <button type="button" onClick={applyUpdate}>{t('yenile')}</button>
    </aside>
  )
}
