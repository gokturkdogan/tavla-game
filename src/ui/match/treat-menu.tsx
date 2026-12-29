'use client'

import { useRef, useState } from 'react'
import { opponent, type Color } from '@/game'
import { odul } from '@/i18n/messages/odul'
import { shopNames } from '@/i18n/shop-names'
import type { Treat } from '@/play/match-view'
import { HOOKAH_SLOT, isHookah, treatGroups, treatPrices, TREATS_PER_PLAYER, type TreatGroup, type TreatId } from '@/shop'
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
  /** Masadakiler, sipariş sırasıyla. */
  treats: readonly Treat[]
  seat: Color
  /** Bağlantı yok, sipariş gönderilemez. */
  locked: boolean
  /** `gift`: ikram karşıdaki oyuncunun önüne iner. */
  order: (item: TreatId, gift: boolean) => Promise<Failure | null>
}

const groups = Object.entries(treatGroups) as [TreatGroup, readonly TreatId[]][]

/** Yeni ikram gelince kalkacak olan. Boş yer varsa null. */
export function replacedBy(treats: readonly Treat[], seat: Color, item: TreatId): Treat | null {
  const own = treats.filter(treat => treat.seat === seat)
  if (isHookah(item)) return own.find(({ slot }) => slot === HOOKAH_SLOT) ?? null
  const plates = own.filter(({ slot }) => slot !== HOOKAH_SLOT)
  return plates.length < TREATS_PER_PLAYER ? null : plates.reduce((oldest, treat) => (treat.no < oldest.no ? treat : oldest))
}

/** Masaya ikram söyleme veya rakibe gönderme. Sipariş kabul edilince kutu kapanır, ikramın masaya inişi görünür. */
export function TreatMenu({ gold, treats, seat, locked, order }: Props) {
  const t = useText(odul)
  const { locale } = useLocale()
  const failureText = useFailureText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [item, setItem] = useState<TreatId>(groups[0]![1][0]!)
  const [gift, setGift] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  const names = shopNames[locale]
  const missing = treatPrices[item] - gold
  const leaving = replacedBy(treats, gift ? opponent(seat) : seat, item)
  const priceOf = (id: TreatId) => t('altin', { sayi: treatPrices[id] })
  const note = () => {
    if (failure) return failureText(failure)
    if (missing > 0) return t('eksik', { fiyat: t('altin', { sayi: missing }) })
    if (leaving) return t('ikramKalkar', { ad: names[leaving.item] })
    return t(isHookah(item) ? 'nargileYeri' : 'ikramKalir')
  }

  async function send() {
    setPending(true)
    setFailure(null)
    const failed = await order(item, gift)
    setPending(false)
    if (failed) return setFailure(failed)
    // Sonraki ikram yanlışlıkla rakibe gitmesin.
    setGift(false)
    dialog.current?.close()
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
      <Sheet ref={dialog} title={t('ikramSoyle')} wide>
        <p className={styles.balance}><Coin /> {t('altin', { sayi: gold })}</p>
        <label className={styles.gift}>
          <input
            type="checkbox"
            checked={gift}
            disabled={pending}
            onChange={event => {
              setGift(event.target.checked)
              setFailure(null)
            }}
          />
          <span><b>{t('rakibeGonder')}</b> <small>{t('rakibeNot')}</small></span>
        </label>
        {groups.map(([group, ids]) => (
          <section key={group} className={styles.group} aria-labelledby={`ikram-${group}`}>
            <h3 id={`ikram-${group}`}>{t(group)}</h3>
            <ul className={styles.items}>
              {ids.map(id => (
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
          </section>
        ))}
        <div className={styles.order}>
          <div role="status" className={styles.note} data-hata={failure !== null}>{note()}</div>
          <Button tone="ana" disabled={pending || locked || missing > 0} onClick={send}>{t(gift ? 'gonder' : 'soyle', { ad: names[item], fiyat: priceOf(item) })}</Button>
        </div>
      </Sheet>
    </>
  )
}
