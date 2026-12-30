'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Bond } from '@/friends'
import { opponent, type Color } from '@/game'
import { arkadas } from '@/i18n/messages/arkadas'
import { gecmis } from '@/i18n/messages/gecmis'
import { mac } from '@/i18n/messages/mac'
import { odul } from '@/i18n/messages/odul'
import { RECENT_MATCHES, type Player, type Standing } from '@/play/match-view'
import type { Points } from '@/play/rewards'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import type { ProfilesAnswer, ProfileSource } from './match-profiles'
import styles from './player-sheet.module.css'

const slots = Array.from({ length: RECENT_MATCHES }, (_, i) => i)

/** Son maçlar harfle ve renkle ayrılır. Oynanmamış maçın yeri boş durur, iki sütun hizalı kalır. */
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

function PlayerCard({ player, points, standing, own }: { player: Player; points: number | undefined; standing: Standing | undefined; own: boolean }) {
  const t = useText(mac)
  const reward = useText(odul)
  const { locale } = useLocale()
  const number = new Intl.NumberFormat(locale)
  const rows = [
    [reward('siralama'), standing && (standing.rank === null ? '–' : number.format(standing.rank))],
    [reward('maclar'), standing && number.format(standing.played)],
    [t('galibiyetler'), standing && number.format(standing.won)],
  ] as const
  return (
    <li className={styles.player}>
      <Avatar id={player.avatar} name="" size={64} frame={player.frame} />
      <h3><PlayerName name={player.name} effect={player.effect} /></h3>
      <span className={styles.side}>{t(own ? 'sen' : 'rakibin')}</span>
      <strong className={styles.points}>
        <PointStar />
        {points === undefined ? '…' : <><span aria-hidden="true">{number.format(points)}</span><Spoken>{reward('puan', { sayi: points })}</Spoken></>}
      </strong>
      <dl>
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '…'}</dd></div>)}
      </dl>
      <Recent recent={standing?.recent ?? []} />
    </li>
  )
}

type Props = {
  players: Readonly<Record<Color, Player>>
  viewer: Color
  /** Masada o an yazan genel puanlar. Masa yoksa karnedeki puan yazılır. */
  points?: Points
  source: ProfileSource
  onClose: () => void
}

const bondTexts = { none: 'ekle', received: 'istegiKabul', sent: 'bekliyor', friends: 'arkadassiniz' } as const satisfies Record<Bond, string>

/** Maçtaki iki oyuncunun profili yan yana. Kurulunca açılır, karneyi her açılışta yeniden okur. Süren maç arkada devam eder. */
export function PlayerSheet({ players, viewer, points, source: { load, befriend }, onClose }: Props) {
  const t = useText(mac)
  const friend = useText(arkadas)
  const history = useText(gecmis)
  const failureText = useFailureText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [answer, setAnswer] = useState<ProfilesAnswer | null>(null)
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
    if (bond) setAnswer(now => now && { ...now, bond })
  }

  const failure = answer?.failure ?? refused
  // Yüklenirken düğme yerini tutar, kutu sonradan uzamaz.
  const bond = answer ? answer.bond : 'none'

  return (
    <Sheet ref={dialog} title={t('oyuncular')} wide onClose={onClose}>
      <ul className={styles.players} aria-busy={answer === null}>
        {[viewer, opponent(viewer)].map(color => (
          <PlayerCard key={color} player={players[color]} points={points ? points[color] : answer?.standings?.[color].points} standing={answer?.standings?.[color]} own={color === viewer} />
        ))}
      </ul>
      <div role="status" className={styles.note} data-hata={failure !== null}>
        {failure ? failureText(failure) : t('sonMaclarNotu', { sayi: RECENT_MATCHES })}
      </div>
      {bond && <Button tone="ikincil" disabled={!answer || busy || bond === 'sent' || bond === 'friends'} onClick={ask}>{friend(bondTexts[bond])}</Button>}
      <Spoken live>{answer && (bond === 'sent' || bond === 'friends') && friend(bondTexts[bond])}</Spoken>
      {answer?.failure && <Button tone="ana" onClick={retry}>{history('tekrarDene')}</Button>}
    </Sheet>
  )
}
