'use client'

import { useRef } from 'react'
import { odul } from '@/i18n/messages/odul'
import type { Player } from '@/play/match-view'
import { rates, winRates } from '@/play/rewards'
import type { Wallet } from '@/shop'
import { Avatar } from '../avatar'
import { Coin, PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { Sheet } from '../sheet'
import styles from './wallet-card.module.css'

const stats = [['ciftler', 'doubles'], ['kapilar', 'doors'], ['kirilanlar', 'hits'], ['toplananlar', 'borneOff']] as const

/** Oyuncunun masadaki görünüşü, puanı, altını ve bunların geldiği işler. */
export function WalletCard({ player, wallet, rank }: { player: Player; wallet: Wallet; rank: number | null }) {
  const t = useText(odul)
  const { locale } = useLocale()
  const number = new Intl.NumberFormat(locale)
  const guide = useRef<HTMLDialogElement>(null)
  return (
    <section className={styles.card} aria-label={t('birikim')}>
      <Avatar id={player.avatar} name="" size={88} frame={player.frame} />
      <div className={styles.who}>
        <h2><PlayerName name={player.name} effect={player.effect} /></h2>
        <p>{rank === null ? t('sirasiz') : t('sira', { sayi: rank })}</p>
      </div>
      <dl className={styles.balance}>
        <div><dt>{t('puanAd')}</dt><dd><PointStar />{number.format(wallet.points)}</dd></div>
        <div><dt>{t('altinAd')}</dt><dd><Coin />{number.format(wallet.gold)}</dd></div>
      </dl>
      <dl className={styles.stats}>
        {stats.map(([label, key]) => <div key={key}><dt>{t(label)}</dt><dd>{number.format(wallet[key])}</dd></div>)}
      </dl>
      <button type="button" className={styles.how} onClick={() => guide.current?.showModal()}>{t('nasil')}</button>
      <Sheet ref={guide} title={t('nasil')}>
        <p className={styles.note}>{t('nasilMetin')}</p>
        <ul className={styles.rates}>
          {(['kapi', 'cift', 'kirma', 'ilkPul', 'pul'] as const).map(kind => (
            <li key={kind}><span>{t(kind)}</span><strong><PointStar />{t('puan', { sayi: rates[kind] })}</strong></li>
          ))}
          {(['normal', 'mars', 'katmerli'] as const).map(kind => (
            <li key={kind}>
              <span>{t(kind)}</span>
              <strong><PointStar />{t('puan', { sayi: winRates[kind].points })}</strong>
              <strong><Coin />{t('altin', { sayi: winRates[kind].gold })}</strong>
            </li>
          ))}
        </ul>
        <p className={styles.note}>{t('kisaMac')}</p>
      </Sheet>
    </section>
  )
}
