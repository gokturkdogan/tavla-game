'use client'

import { useRef } from 'react'
import { pwa } from '@/i18n/messages/pwa'
import { useText } from '../locale-provider'
import { Sheet } from '../sheet'
import { askInstall, useInstallWay } from './install-offer'
import styles from './pwa.module.css'

/** iPhone'daki simgeler, oyuncu ekranda aradığını şekliyle tanısın. */
const icons = {
  iosPaylas: 'M8 9H6.5A1.5 1.5 0 0 0 5 10.5v8A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17.5 9H16M12 15V3.5M8.5 7 12 3.5 15.5 7',
  iosEkle: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM12 8.5v7M8.5 12h7',
  iosOnay: 'm5 12.5 4.5 4.5L19 7.5',
} as const

/** Yalnız kurulum mümkünken görünür. Oyuna giriş şartı değildir. */
export function Install({ className }: { className: string | undefined }) {
  const t = useText(pwa)
  const way = useInstallWay()
  const dialog = useRef<HTMLDialogElement>(null)
  if (!way) return null
  if (way === 'istem') return <button type="button" className={className} onClick={askInstall}>{t('yukle')}</button>
  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>{t('anaEkran')}</button>
      <Sheet ref={dialog} title={t('anaEkran')}>
        <p>{t('kurMetin')}</p>
        <ol className={styles.steps}>
          {(['iosPaylas', 'iosEkle', 'iosOnay'] as const).map(step => (
            <li key={step}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[step]} /></svg>
              <span>{t(step)}</span>
            </li>
          ))}
        </ol>
        <p className={styles.note}>{t('iosGiris')}</p>
      </Sheet>
    </>
  )
}
