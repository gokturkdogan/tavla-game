'use client'

import { useSyncExternalStore } from 'react'
import { mac } from '@/i18n/messages/mac'
import type { TurnClock } from '@/live/turn-clock'
import { useText } from '../locale-provider'
import { Spoken } from '../spoken'
import styles from './match-table.module.css'

/** Bu kadar saniye kalınca gösterge kalınlaşır ve sırası gelen oyuncuya söylenir. */
const LOW = 15

const none = () => null

/** Sıradaki oyuncunun kalan süresi. `own`: süre bu ekranın oyuncusunundur. */
export function Clock({ time, own }: { time: TurnClock; own: boolean }) {
  const t = useText(mac)
  const seconds = useSyncExternalStore(time.subscribe, time.seconds, none)
  if (seconds === null) return null
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return (
    <>
      <span role="timer" className={styles.clock} aria-label={t('kalanSure', { sure: text })} data-az={seconds <= LOW}>{text}</span>
      {own && <Spoken live>{seconds <= LOW && t('azSure', { sayi: LOW })}</Spoken>}
    </>
  )
}
