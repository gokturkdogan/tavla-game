'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { soz } from '@/i18n/messages/soz'
import { emojiIds, phraseIds, SAY_GAP_MS, type SayId } from '@/says'
import { useText } from '../locale-provider'
import { Emoji } from './emoji'
import menuStyles from './match-menu.module.css'
import styles from './talk-menu.module.css'

const GAP = SAY_GAP_MS / 1000

type Props = {
  /** Ekran açılırken son sözden kalan bekleme, saniye. */
  wait: number
  locked: boolean
  /** Sözü gönderir, yenisi için beklenecek saniyeyi döndürür. */
  onSay: (say: SayId) => Promise<number>
}

/** Konuşma balonu düğmesi ve ondan açılan seçim kutusu. Masayı kapatmaz: dışına dokununca kapanır, dokunuş yerine ulaşır. */
export function TalkMenu({ wait, locked, onSay }: Props) {
  const t = useText(soz)
  const box = useId()
  const root = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const [asked, setAsked] = useState(false)
  const [sending, setSending] = useState(false)
  const [left, setLeft] = useState(wait)
  const blocked = locked || sending || left > 0
  const open = asked && !blocked

  useEffect(() => {
    if (left === 0) return
    const timer = setTimeout(() => setLeft(left - 1), 1_000)
    return () => clearTimeout(timer)
  }, [left])

  useEffect(() => {
    if (!open) return
    const outside = ({ target }: PointerEvent) => { if (!root.current?.contains(target as Node)) setAsked(false) }
    const escape = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return
      setAsked(false)
      opener.current?.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  async function pick(say: SayId) {
    setAsked(false)
    opener.current?.focus()
    setSending(true)
    setLeft(await onSay(say))
    setSending(false)
  }

  return (
    <div ref={root} className={styles.talk}>
      <div className={styles.anchor}>
        {/* Beklerken kapatılmaz, yalnız işlemez: klavye odağı düğmede kalır. */}
        <button ref={opener} type="button" className={`${menuStyles.open} ${styles.opener}`} aria-label={t(left > 0 ? 'bekle' : 'dugme')} aria-expanded={open} aria-controls={open ? box : undefined} aria-disabled={blocked} onClick={() => { if (!blocked) setAsked(!asked) }}>
          {left > 0 ? (
            <>
              <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13.5" pathLength={GAP} strokeDasharray={GAP} strokeDashoffset={GAP - Math.min(left, GAP)} /></svg>
              <b aria-hidden="true">{left}</b>
            </>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 4c5 0 8.5 3 8.5 7s-3.5 7-8.5 7c-.9 0-1.8-.1-2.6-.3L5 20.3l.7-4C4.3 15 3.5 13.1 3.5 11 3.5 7 7 4 12 4z" />
              <path className={styles.dots} d="M8.2 11h.01M12 11h.01M15.8 11h.01" />
            </svg>
          )}
        </button>
        {open && <span className={styles.tail} aria-hidden="true" />}
      </div>
      {open && (
        <div id={box} className={styles.box} role="group" aria-label={t('kutu')}>
          <ul className={styles.emojis}>
            {emojiIds.map(id => <li key={id}><button type="button" aria-label={t(id)} onClick={() => void pick(id)}><Emoji id={id} name="" size={40} /></button></li>)}
          </ul>
          <ul className={styles.phrases}>
            {phraseIds.map(id => <li key={id}><button type="button" onClick={() => void pick(id)}>{t(id)}</button></li>)}
          </ul>
        </div>
      )}
    </div>
  )
}
