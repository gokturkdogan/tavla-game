'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useState } from 'react'
import type { FriendBook } from '@/friends'
import { gecmis } from '@/i18n/messages/gecmis'
import { mac } from '@/i18n/messages/mac'
import { odul } from '@/i18n/messages/odul'
import { appendPage } from '@/play/history'
import type { MatchHistory as History, PastMatch, Player } from '@/play/match-view'
import { call, signedOut, useFailureText, type Failure } from './api'
import { Avatar } from './avatar'
import { Button } from './button'
import { Coin, PointStar } from './coin'
import { useLocale, useText } from './locale-provider'
import { matchProfiles } from './match/match-profiles'
import { PlayerSheet } from './match/player-sheet'
import styles from './match-history.module.css'
import { PlayerName } from './player-name'
import { endSession } from './session-notes'

const reasons = { resign: 'teslim', timeout: 'sure' } as const

/** Satırın tamamı rakibin profilini açar. */
function Row({ match: { finishedAt, won, kind, reason, rival, earned }, onOpen }: { match: PastMatch; onOpen: () => void }) {
  const t = useText(gecmis)
  const m = useText(mac)
  const o = useText(odul)
  const { locale } = useLocale()
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(finishedAt))
  return (
    <li className={styles.match}>
      <Avatar id={rival.avatar} name="" size={44} frame={rival.frame} />
      <span className={styles.head}>
        <span className={styles.rival}><PlayerName name={rival.name} effect={rival.effect} /></span>
        <strong data-kazandi={won}>{t(won ? 'kazandin' : 'kaybettin')}</strong>
      </span>
      <span className={styles.detail}>
        <span>{[t(kind), reason !== 'board' && t(reasons[reason])].filter(Boolean).join(' · ')}</span>
        <time dateTime={finishedAt}>{date}</time>
        {/* Ödül sisteminden önceki ve çok kısa maçın kazancı yoktur. */}
        {earned && (
          <span className={styles.earned}>
            <span><PointStar />{o('puan', { sayi: earned.points })}</span>
            {earned.gold > 0 && <span><Coin />{o('altin', { sayi: earned.gold })}</span>}
          </span>
        )}
      </span>
      <button type="button" className={styles.open} aria-haspopup="dialog" aria-label={m('profilAc', { ad: rival.name })} onClick={onOpen} />
    </li>
  )
}

const page = (after: string | null) => call<History>('GET', `/api/matches${after ? `?after=${after}` : ''}`)

/** Yalnız oyuncunun kendi biten maçları. Sayfalar istendikçe gelir, dil değişince yalnız yazılar değişir. `onBook` rakibe istek gidince yenilenen arkadaş listesini alır. */
export function MatchHistory({ player, onBook }: { player: Player; onBook?: (book: FriendBook) => void }) {
  const t = useText(gecmis)
  const failureText = useFailureText()
  const router = useRouter()
  const [history, setHistory] = useState<History | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(true)
  const [opened, setOpened] = useState<PastMatch | null>(null)

  function leaveForLogin() {
    endSession()
    router.refresh()
  }

  function take({ data, failure: failed }: Awaited<ReturnType<typeof page>>) {
    setPending(false)
    if (signedOut(failed)) return leaveForLogin()
    if (failed || !data.matches) return setFailure(failed ?? { key: 'beklenmeyen' })
    setHistory(now => appendPage(now, data as History))
  }
  const takeFirst = useEffectEvent(take)
  useEffect(() => {
    let closed = false
    void page(null).then(answer => { if (!closed) takeFirst(answer) })
    return () => { closed = true }
  }, [])

  /** Sonraki sayfa. Hatadan sonra aynı sayfa yeniden istenir. */
  function more() {
    setPending(true)
    setFailure(null)
    void page(history?.next ?? null).then(take)
  }

  return (
    <section className={styles.history} aria-busy={pending}>
      <header>
        <h2>{t('baslik')}</h2>
        {history && history.played > 0 && <p>{t('ozet', { sayi: history.played })} · {t('galibiyet', { sayi: history.won })}</p>}
      </header>
      {history && history.matches.length > 0 && <p className={styles.note}>{t('dokun')}</p>}
      {history && history.matches.length > 0 && <ul>{history.matches.map(match => <Row key={match.id} match={match} onOpen={() => setOpened(match)} />)}</ul>}
      <p role="status" className={failure ? styles.failure : styles.note}>
        {failure ? failureText(failure) : pending ? t('yukleniyor') : history?.played === 0 ? t('bos') : ''}
      </p>
      {(failure || history?.next) && <Button tone="ikincil" disabled={pending} onClick={more}>{t(failure ? 'tekrarDene' : 'dahaFazla')}</Button>}
      {opened && (
        <PlayerSheet
          players={opened.seat === 'A' ? { A: player, B: opened.rival } : { A: opened.rival, B: player }}
          viewer={opened.seat}
          source={matchProfiles(opened.id, leaveForLogin, onBook)}
          onClose={() => setOpened(null)}
        />
      )}
    </section>
  )
}
