'use client'

import { useRef, useState } from 'react'
import { odul } from '@/i18n/messages/odul'
import { shopNames } from '@/i18n/shop-names'
import { treatIds, treatPrices, TREATS_PER_PLAYER, type TreatId } from '@/shop'
import { useFailureText, type Failure } from '../api'
import { Button } from '../button'
import { Coin } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { Picture } from '../picture'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import menuStyles from './match-menu.module.css'
import styles from './treat-menu.module.css'

type Props = {
  gold: number
  /** Oyuncunun bu maçta söylediği ikram sayısı. */
  served: number
  /** Bağlantı yok, sipariş gönderilemez. */
  locked: boolean
  order: (item: TreatId) => Promise<Failure | null>
}

/** Masaya ikram söyleme. Sipariş kabul edilince kutu kapanır, ikramın masaya inişi görünür. */
export function TreatMenu({ gold, served, locked, order }: Props) {
  const t = useText(odul)
  const { locale } = useLocale()
  const failureText = useFailureText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [item, setItem] = useState<TreatId>(treatIds[0])
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  const names = shopNames[locale]
  const full = served >= TREATS_PER_PLAYER
  const missing = treatPrices[item] - gold
  const priceOf = (id: TreatId) => t('altin', { sayi: treatPrices[id] })

  async function send() {
    setPending(true)
    setFailure(null)
    const failed = await order(item)
    setPending(false)
    if (failed) setFailure(failed)
    else dialog.current?.close()
  }

  return (
    <>
      <button
        type="button"
        className={menuStyles.open}
        aria-label={t('ikramSoyle')}
        aria-haspopup="dialog"
        onClick={() => {
          setFailure(null)
          dialog.current?.showModal()
        }}
      >
        {/* Dumanı tüten fincan. */}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10.5h11v3.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14zM16 11.5h1.3a2.2 2.2 0 0 1 0 4.4h-1.8M4 21.5h13M8.5 7.5c-1.2-1.4 1.2-2.2 0-4M12.5 7.5c-1.2-1.4 1.2-2.2 0-4" /></svg>
      </button>
      <Sheet ref={dialog} title={t('ikramSoyle')}>
        <p className={styles.balance}>
          <span><Coin /> {t('altin', { sayi: gold })}</span>
          <span>{t('ikramYeri', { sayi: served, toplam: TREATS_PER_PLAYER })}</span>
        </p>
        <ul className={styles.items}>
          {treatIds.map(id => (
            <li key={id}>
              <button
                type="button"
                className={styles.item}
                aria-pressed={id === item}
                onClick={() => {
                  setItem(id)
                  setFailure(null)
                }}
              >
                <Picture src={`/treats/${id}.webp`} alt="" width={64} height={64} />
                <Spoken>{t('fiyatli', { ad: names[id], fiyat: priceOf(id) })}</Spoken>
                <span aria-hidden="true">{names[id]}</span>
                <b aria-hidden="true"><Coin />{treatPrices[id]}</b>
              </button>
            </li>
          ))}
        </ul>
        <div className={styles.order}>
          <div role="status" className={styles.note} data-hata={failure !== null}>
            {failure ? failureText(failure) : full ? t('ikramDoldu') : missing > 0 ? t('eksik', { fiyat: t('altin', { sayi: missing }) }) : t('ikramKalir')}
          </div>
          <Button tone="ana" disabled={pending || locked || full || missing > 0} onClick={send}>{t('soyle', { ad: names[item], fiyat: priceOf(item) })}</Button>
        </div>
      </Sheet>
    </>
  )
}
