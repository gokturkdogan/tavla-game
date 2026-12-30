'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { isSpecialAvatar } from '@/avatars'
import { dailyGifts, dayOf, stepOf, streakToday, type Daily, type DailyGift, type Opened } from '@/daily'
import { avatarNames } from '@/i18n/avatar-names'
import { gunluk } from '@/i18n/messages/gunluk'
import { odul } from '@/i18n/messages/odul'
import { shopNames } from '@/i18n/shop-names'
import type { Player } from '@/play/match-view'
import type { ItemId } from '@/shop'
import { useFailureText, type Failure } from '../api'
import { Button } from '../button'
import { useLocale, useText } from '../locale-provider'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import { Flame, GiftIcon } from './daily-icons'
import styles from './daily.module.css'
import { GiftStage } from './gift-stage'
import { greeted } from './greeted'

export type DailyActions = {
  /** Bugünün sandığını açar. Hediyeyi sunucu söyler. */
  claim: () => Promise<{ data: Partial<Opened>; failure: Failure | null }>
  /** Kazanılan ürünü takar. */
  wear: (item: ItemId) => Promise<Failure | null>
  /** Altın, görünüş ya da gün değişti, sayfa sunucudan yenilenir. */
  onChange: () => void
}
type Props = DailyActions & {
  daily: Daily
  player: Player
  /** Oyuncu lobide boştaysa günün sandığı kendiliğinden bir kez açılır. */
  greet: boolean
}

/** Üst çubuktaki seri alevi ve günlük sandık kutusu. */
export function DailyChest({ daily: served, player, greet, claim, wear, onChange }: Props) {
  const t = useText(gunluk)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  // Sandık açılınca sonuç hemen görünür, sayfa kutu kapanınca yenilenir.
  const [latest, setLatest] = useState<Daily | null>(null)
  const daily = latest && latest.day >= served.day ? latest : served
  const changed = useRef(false)
  const ready = daily.gift === null

  function show() {
    // İçerik kutudan önce hazır olur, kutu boş görünmez ve odak "Sandığı aç" düğmesine gelir.
    flushSync(() => setOpen(true))
    dialog.current?.showModal()
  }

  const greetPlayer = useEffectEvent(() => {
    if (!greet || !ready || greeted.has(daily.day) || document.querySelector('dialog[open]')) return
    greeted.add(daily.day)
    show()
  })
  // Önce lobi görünür, sandık onun üstüne gelir.
  useEffect(() => {
    const timer = setTimeout(() => greetPlayer(), 600)
    return () => clearTimeout(timer)
  }, [greet, daily.day])

  // Gece açık kalan sayfa ertesi gün öne gelince yeni sandığı ister.
  const wake = useEffectEvent(() => { if (!open && !document.hidden && dayOf(new Date()) > daily.day) onChange() })
  useEffect(() => {
    const listen = () => wake()
    document.addEventListener('visibilitychange', listen)
    return () => document.removeEventListener('visibilitychange', listen)
  }, [])

  return (
    <>
      <button type="button" className={styles.streak} aria-haspopup="dialog" onClick={show}>
        <Spoken>{t('dugme', { sayi: daily.streak })}{ready && `, ${t('hazir')}`}</Spoken>
        <Flame lit={!ready} />
        <span className={styles.count} aria-hidden="true">{daily.streak}</span>
        {ready && <span className={styles.dot} aria-hidden="true" />}
      </button>
      <Sheet wide ref={dialog} title={t('baslik')} onClose={() => {
        setOpen(false)
        if (changed.current) onChange()
        changed.current = false
      }}>
        {open && <Chest
          daily={daily}
          player={player}
          claim={async () => {
            const result = await claim()
            if (result.data.daily) {
              changed.current = true
              setLatest(result.data.daily)
            }
            return result
          }}
          wear={async item => {
            const failed = await wear(item)
            if (!failed) changed.current = true
            return failed
          }}
        />}
      </Sheet>
    </>
  )
}

function Chest({ daily, player, claim, wear }: Pick<Props, 'daily' | 'player' | 'claim' | 'wear'>) {
  const t = useText(gunluk)
  const o = useText(odul)
  const failureText = useFailureText()
  const { locale } = useLocale()
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [worn, setWorn] = useState(false)
  const status = useRef<HTMLParagraphElement>(null)
  const { gift } = daily
  const streak = streakToday(daily)
  const step = stepOf(streak)
  const { pool } = dailyGifts[step]!

  const promise = (day: DailyGift) => {
    const gold = o('altin', { sayi: day.gold })
    return day.pool ? t('ikisi', { altin: gold, urun: t(day.pool) }) : gold
  }
  const nameOf = (item: ItemId) => (isSpecialAvatar(item) ? avatarNames[locale][item] : shopNames[locale][item])
  const wearing = worn || (gift?.item != null && ([player.avatar, player.frame, player.effect] as (string | null)[]).includes(gift.item))

  /** Basılan düğme kaybolur, odak sonucu söyleyen yazıya geçer. */
  async function run(work: () => Promise<Failure | null>) {
    if (busy) return
    setBusy(true)
    setFailure(null)
    status.current?.focus()
    setFailure(await work())
    setBusy(false)
  }
  const openChest = () => run(async () => {
    const { data, failure: failed } = await claim()
    return failed ?? (data.daily?.gift ? null : { key: 'beklenmeyen' })
  })

  const news = failure ? failureText(failure)
    : worn ? t('takildi')
    : gift && shown ? t('kazandin', { hediye: gift.item ? t('ikisi', { altin: o('altin', { sayi: gift.gold }), urun: nameOf(gift.item) }) : o('altin', { sayi: gift.gold }) })
    : gift || busy ? t('aciliyor')
    : t('bugunku', { hediye: promise(dailyGifts[step]!) })

  return (
    <div className={styles.box}>
      <GiftStage player={player} kind={pool ?? 'altin'} busy={busy} gift={gift} onShown={() => setShown(true)} onTap={gift || busy ? undefined : openChest} />
      <div className={styles.side}>
        <p className={styles.run}><Flame lit={gift !== null} />{daily.streak > 0 ? t('seri', { sayi: daily.streak }) : t('seriBaslar')}</p>
        <ol className={styles.days}>
          {dailyGifts.map((day, i) => {
            const taken = i < step || (i === step && gift !== null)
            return (
              <li key={i} data-bugun={i === step} data-alindi={taken} aria-current={i === step ? 'date' : undefined}>
                <Spoken>{t('gun', { sayi: i + 1 })}{i === step && `, ${t('bugun')}`}: {promise(day)}{taken && `, ${t('alindi')}`}</Spoken>
                <span aria-hidden="true">{i + 1}</span>
                <GiftIcon pool={day.pool} />
                <b aria-hidden="true">{taken ? '✓' : `+${day.gold}`}</b>
              </li>
            )
          })}
        </ol>
        <p ref={status} role="status" tabIndex={-1} className={failure ? styles.failure : styles.news} data-kazandi={gift !== null && shown && !failure}>{news}</p>
        {/* Düğme ile yarın notu aynı yeri paylaşır, sandık açılırken kutu boy değiştirmez. */}
        <div className={styles.action}>
          {!gift || !shown ? <Button tone="ana" disabled={busy || gift !== null} onClick={openChest}>{t('ac')}</Button>
            : gift.item && !wearing ? <Button tone="ana" disabled={busy} onClick={() => run(async () => {
              const failed = await wear(gift.item!)
              if (!failed) setWorn(true)
              return failed
            })}>{o('tak')}</Button>
              : <p className={styles.note}>{t('yarin')}</p>}
        </div>
      </div>
    </div>
  )
}
