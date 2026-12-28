import { useRef } from 'react'
import { lobi } from '@/i18n/messages/lobi'
import { matchPolicy } from '@/match-policy'
import { useText } from '../locale-provider'
import { Sheet } from '../sheet'
import styles from './lobby.module.css'

/** Kısa oyun kuralları ve onları açan düğme. */
export function Rules() {
  const t = useText(lobi)
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className={styles.quiet} onClick={() => dialog.current?.showModal()}>{t('kurallar')}</button>
      <Sheet ref={dialog} title={t('kurallar')}>
        <ul className={styles.rules}>
          <li>{t('kuralAmac')}</li>
          <li>{t('kuralZar')}</li>
          <li>{t('kuralKapi')}</li>
          <li>{t('kuralKirik')}</li>
          <li>{t('kuralMars')}</li>
          <li>{t('kuralSure', { sayi: matchPolicy.turnSeconds })}</li>
        </ul>
      </Sheet>
    </>
  )
}
