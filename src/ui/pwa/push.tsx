'use client'

import { useEffect, useState } from 'react'
import { cihaz } from '@/i18n/messages/cihaz'
import { useText } from '../locale-provider'
import { Install } from './install'
import { useInstallWay } from './install-offer'
import { clearNotices, usePush, type PushState } from './push-client'
import styles from './pwa.module.css'

/** Açma denemesinin sonucu. İzin penceresini kapatan oyuncuya bir şey söylenmez. */
const outcome = (state: PushState | null) => (state === 'acik' ? 'acildi' : state === 'engelli' ? 'engelli' : state === null ? 'olmadi' : null)

type Props = { pushKey: string | null }

/** Lobideki sessiz öneri. Bildirim kapalıyken görünür, izni yalnız dokununca sorar. */
export function PushLink({ pushKey, className }: Props & { className: string | undefined }) {
  const t = useText(cihaz)
  const { state, busy, turnOn } = usePush(pushKey)
  const [note, setNote] = useState<ReturnType<typeof outcome>>(null)
  if (!pushKey) return null
  return (
    <>
      {state === 'kapali' && <button type="button" className={className} disabled={busy} onClick={async () => setNote(outcome(await turnOn()))}>{t('ac')}</button>}
      <p role="status" className={styles.result}>{note && t(note)}</p>
    </>
  )
}

/** Arkadaşlarım bölümündeki ayar. iPhone'da bildirim yalnız ana ekrana eklenmiş oyunda vardır, orada bunun yolu anlatılır. */
export function PushSwitch({ pushKey }: Props) {
  const t = useText(cihaz)
  const way = useInstallWay()
  const { state, busy, turnOn, turnOff } = usePush(pushKey)
  const [note, setNote] = useState<ReturnType<typeof outcome> | 'kapandi'>(null)
  useEffect(() => { void clearNotices().catch(() => {}) }, [])
  if (!pushKey || !state) return null
  if (state === 'yok') return way === 'ios' && <div className={styles.push}><p className={styles.note}>{t('iphone')}</p><Install className={styles.link} /></div>

  async function change(on: boolean) {
    if (busy) return
    setNote(null)
    setNote(on ? outcome(await turnOn()) : await turnOff() ? 'kapandi' : 'olmadi')
  }
  return (
    <div className={styles.push}>
      <label className={styles.switch}>
        <span>{t('anahtar')}</span>
        <input type="checkbox" role="switch" checked={state === 'acik'} disabled={state === 'engelli'} onChange={event => { void change(event.target.checked) }} />
      </label>
      <p role="status" className={styles.note}>{t(state === 'engelli' ? 'engelli' : note ?? 'anlatim')}</p>
    </div>
  )
}
