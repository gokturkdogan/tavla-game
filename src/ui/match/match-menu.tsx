'use client'

import { useEffect, useRef } from 'react'
import { kurallar } from '@/i18n/messages/kurallar'
import { mac } from '@/i18n/messages/mac'
import { ortak } from '@/i18n/messages/ortak'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { RulesSheet } from '../rules'
import { Sheet } from '../sheet'
import { SoundSheet } from '../sound-settings'
import styles from './match-menu.module.css'

type Props = {
  /** Maç bitti, yalnız ayarlar ve kurallar kalır. */
  over: boolean
  /** Teslimde sayılacak sonuç. Hiç pul toplamayan mars olur. */
  mars?: boolean
  /** Şu an yeni karar alınamaz. */
  locked?: boolean
  /** Lobiye dönünce süren maça ne olacağı. Verilmezse maç sunucuda sürer. */
  leaveNote?: string
  onLeave: () => void
  /** Verilmezse teslim seçeneği yoktur. */
  onResign?: () => void
}

/** Maçın tek menüsü. Çıkmak maçı bitirmez, teslim olmak ayrı onay ister. */
export function MatchMenu({ over, mars = false, locked = false, leaveNote, onLeave, onResign }: Props) {
  const t = useText(mac)
  const common = useText(ortak)
  const rulesText = useText(kurallar)
  const [menu, rules, soundSheet, confirm] = [useRef<HTMLDialogElement>(null), useRef<HTMLDialogElement>(null), useRef<HTMLDialogElement>(null), useRef<HTMLDialogElement>(null)]

  // Soru açıkken maç biterse verilecek karar kalmaz.
  useEffect(() => { if (over) confirm.current?.close() }, [over, confirm])

  const swap = (next: typeof menu) => {
    menu.current?.close()
    next.current?.showModal()
  }
  return (
    <>
      <button type="button" className={styles.open} aria-label={t('menu')} aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7.5h14M5 12h14M5 16.5h14" /></svg>
      </button>
      <Sheet ref={menu} title={t('menu')}>
        <Button tone="ikincil" onClick={() => swap(rules)}>{rulesText('baslik')}</Button>
        <Button tone="ikincil" onClick={() => swap(soundSheet)}>{common('sesAyarlari')}</Button>
        <Button tone="ikincil" aria-describedby={over ? undefined : 'mac-surer'} onClick={onLeave}>{t('lobiyeDon')}</Button>
        {!over && (
          <>
            <p id="mac-surer" className={styles.note}>{leaveNote ?? t('macSurer')}</p>
            {onResign && <Button tone="ikincil" disabled={locked} onClick={() => swap(confirm)}>{t('teslimOl')}</Button>}
          </>
        )}
      </Sheet>
      <RulesSheet ref={rules} />
      <SoundSheet ref={soundSheet} />
      <Sheet ref={confirm} title={t('teslimSoru')} closeText={t('oyunaDon')}>
        <p>{t(mars ? 'teslimMars' : 'teslimNormal')}</p>
        <Button
          tone="tehlike"
          disabled={locked}
          onClick={() => {
            confirm.current?.close()
            onResign?.()
          }}
        >
          {t('teslimOl')}
        </Button>
      </Sheet>
    </>
  )
}
