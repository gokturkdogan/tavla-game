'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Bond } from '@/friends'
import { arkadas } from '@/i18n/messages/arkadas'
import { gecmis } from '@/i18n/messages/gecmis'
import { mac } from '@/i18n/messages/mac'
import { odul } from '@/i18n/messages/odul'
import { RECENT_MATCHES, type Player } from '@/play/match-view'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import styles from './player-sheet.module.css'
import type { ProfileAnswer, ProfileSource } from './player-source'

const slots = Array.from({ length: RECENT_MATCHES }, (_, i) => i)

/** Son maçlar harfle ve renkle ayrılır. Oynanmamış maçın yeri boş durur, kutu yüklenince uzamaz. */
function Recent({ recent }: { recent: readonly boolean[] }) {
  const t = useText(mac)
  return (
    <ol className={styles.recent} aria-label={t('sonMaclar', { sayi: RECENT_MATCHES })}>
      {slots.map(i => {
        const won = recent[i]
        if (won === undefined) return <li key={i} aria-hidden="true" />
        return (
          <li key={i} data-kazandi={won}>
            <b aria-hidden="true">{t(won ? 'harfGalibiyet' : 'harfMaglubiyet')}</b>
            <Spoken>{t(won ? 'galibiyet' : 'maglubiyet')}</Spoken>
          </li>
        )
      })}
    </ol>
  )
}

type Props = {
  player: Player
  /** Oyuncunun kendi profili. Yalnız karne görünür, eylem yoktur. */
  own: boolean
  /** Masada o an yazan genel puan. Masa yoksa karnedeki puan yazılır. */
  points?: number
  source: ProfileSource
  /** Verilirse kutudan maça davet edilir. Başarılı davetin ardından bekleme ekranına geçilir. */
  invite?: () => Promise<Failure | null>
  onClose: () => void
}

const bondTexts = { none: 'ekle', received: 'istegiKabul', sent: 'bekliyor', friends: 'arkadassiniz' } as const satisfies Record<Bond, string>

/** Tek oyuncunun profili ve karnesi. Kurulunca açılır, karneyi her açılışta yeniden okur. Süren maç arkada devam eder. */
export function PlayerSheet({ player, own, points: shown, source: { load, befriend }, invite, onClose }: Props) {
  const t = useText(mac)
  const friend = useText(arkadas)
  const history = useText(gecmis)
  const reward = useText(odul)
  const failureText = useFailureText()
  const { locale } = useLocale()
  const dialog = useRef<HTMLDialogElement>(null)
  const [answer, setAnswer] = useState<ProfileAnswer | null>(null)
  const [refused, setRefused] = useState<Failure | null>(null)
  const [busy, setBusy] = useState(false)
  const read = useEffectEvent(load)
  useEffect(() => {
    let closed = false
    if (!dialog.current?.open) dialog.current?.showModal()
    void read().then(next => { if (!closed) setAnswer(next) })
    return () => { closed = true }
  }, [])

  function retry() {
    setAnswer(null)
    void load().then(setAnswer)
  }

  async function ask() {
    setBusy(true)
    setRefused(null)
    const { bond, failure } = await befriend()
    setBusy(false)
    setRefused(failure)
    if (bond) setAnswer(now => now?.profile ? { ...now, profile: { ...now.profile, bond } } : now)
  }

  async function inviteNow() {
    setBusy(true)
    setRefused(null)
    const failure = await invite!()
    setBusy(false)
    setRefused(failure)
  }

  const failure = answer?.failure ?? refused
  const standing = answer?.profile?.standing
  const points = shown ?? standing?.points
  // Yüklenirken düğmeler yerini tutar, kutu sonradan uzamaz.
  const bond = own || answer?.failure ? null : answer?.profile?.bond ?? 'none'
  const number = new Intl.NumberFormat(locale)
  const rows = [
    [reward('siralama'), standing && (standing.rank === null ? '–' : number.format(standing.rank))],
    [reward('maclar'), standing && number.format(standing.played)],
    [t('galibiyetler'), standing && number.format(standing.won)],
  ] as const

  return (
    <Sheet ref={dialog} title={t('oyuncuProfili')} wide onClose={onClose}>
      <div className={styles.player} aria-busy={answer === null}>
        <div className={styles.who}>
          <Avatar id={player.avatar} name="" size={64} frame={player.frame} />
          <h3><PlayerName name={player.name} effect={player.effect} /></h3>
          <strong className={styles.points}>
            <PointStar />
            {points === undefined ? '…' : <><span aria-hidden="true">{number.format(points)}</span><Spoken>{reward('puan', { sayi: points })}</Spoken></>}
          </strong>
        </div>
        <div className={styles.record}>
          <dl>
            {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '…'}</dd></div>)}
          </dl>
          <Recent recent={standing?.recent ?? []} />
        </div>
      </div>
      <div role="status" className={styles.note} data-hata={failure !== null}>
        {failure ? failureText(failure) : t('sonMaclarNotu', { sayi: RECENT_MATCHES })}
      </div>
      {bond && (
        <div className={styles.actions}>
          {invite && <Button tone="ana" disabled={!answer || busy} onClick={inviteNow}>{friend('macaDavet')}</Button>}
          <Button tone="ikincil" disabled={!answer || busy || bond === 'sent' || bond === 'friends'} onClick={ask}>{friend(bondTexts[bond])}</Button>
        </div>
      )}
      <Spoken live>{answer && (bond === 'sent' || bond === 'friends') && friend(bondTexts[bond])}</Spoken>
      {answer?.failure && <Button tone="ana" onClick={retry}>{history('tekrarDene')}</Button>}
    </Sheet>
  )
}
