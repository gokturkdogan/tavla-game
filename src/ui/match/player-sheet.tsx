'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { opponent, type Color } from '@/game'
import { gecmis } from '@/i18n/messages/gecmis'
import { mac } from '@/i18n/messages/mac'
import { odul } from '@/i18n/messages/odul'
import { RECENT_MATCHES, type Player, type Standing, type Standings } from '@/play/match-view'
import type { Points } from '@/play/rewards'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import type { Players } from './match-intro'
import styles from './player-sheet.module.css'

export type StandingsAnswer = { readonly standings: Standings | null; readonly failure: Failure | null }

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

function PlayerCard({ player, points, standing, own }: { player: Player; points: number; standing: Standing | undefined; own: boolean }) {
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
      <strong className={styles.points}><PointStar /><span aria-hidden="true">{number.format(points)}</span><Spoken>{reward('puan', { sayi: points })}</Spoken></strong>
      <dl>
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '…'}</dd></div>)}
      </dl>
      <Recent recent={standing?.recent ?? []} />
    </li>
  )
}

type Props = {
  players: Players
  viewer: Color
  /** Masada o an yazan genel puanlar. */
  points: Points
  load: () => Promise<StandingsAnswer>
  onClose: () => void
}

/** Maçtaki iki oyuncunun profili yan yana. Kurulunca açılır, karneyi her açılışta yeniden okur. Maç arkada sürer. */
export function PlayerSheet({ players, viewer, points, load, onClose }: Props) {
  const t = useText(mac)
  const history = useText(gecmis)
  const failureText = useFailureText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [answer, setAnswer] = useState<StandingsAnswer | null>(null)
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

  return (
    <Sheet ref={dialog} title={t('oyuncular')} wide onClose={onClose}>
      <ul className={styles.players} aria-busy={answer === null}>
        {[viewer, opponent(viewer)].map(color => (
          <PlayerCard key={color} player={players[color]} points={points[color]} standing={answer?.standings?.[color]} own={color === viewer} />
        ))}
      </ul>
      <div role="status" className={styles.note} data-hata={Boolean(answer?.failure)}>
        {answer?.failure ? failureText(answer.failure) : t('sonMaclarNotu', { sayi: RECENT_MATCHES })}
      </div>
      {answer?.failure && <Button tone="ana" onClick={retry}>{history('tekrarDene')}</Button>}
    </Sheet>
  )
}
