'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useState } from 'react'
import { mac } from '@/i18n/messages/mac'
import { livePolicy } from '@/live/policy'
import type { MatchNews, MatchView, Rematch } from '@/play/match-view'
import { latest, receive, settle, skip, startPlayback } from '@/play/playback'
import { call, signedOut, unanswered, useFailureText, type Failure } from '../api'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { useFeed } from '../use-feed'
import { MatchTable } from './match-table'
import styles from './match-table.module.css'
import { useCommand } from './use-command'

const TIMEOUT_MS = 8_000
/** Rövanş isteği on saniye taze kalır, bundan önce yenilenir. */
const RENEW_VOTE_MS = 4_000
/** Görünen kare bu sürede bitmezse sıradakiler beklemez. Yavaş telefonda bir atış ve dört pul bunun yarısını sürer. */
const FRAME_LIMIT_MS = 8_000

/**
 * İki cihazlı maç. Kararı sunucu verir, ekran gelen sürümleri sırayla gösterir. Aynı akış kanal açıkken bildirimle,
 * değilken düzenli sorguyla beslenir.
 */
export function OnlineMatch({ initial, initialRematch, live }: { initial: MatchView; initialRematch: Rematch | null; live: boolean }) {
  const t = useText(mac)
  const failureText = useFailureText()
  const router = useRouter()
  const [playback, setPlayback] = useState(() => startPlayback(initial))
  const [rematch, setRematch] = useState(initialRematch)
  const [wanted, setWanted] = useState(initialRematch?.accepted ?? false)
  const [refused, setRefused] = useState<{ failure: Failure; revision: number } | null>(null)
  const [offline, setOffline] = useState(false)
  const [announce] = useState(initial.last?.type === 'opening' && !initial.ending)
  const path = `/api/matches/${initial.id}` as const

  const known = latest(playback)
  const match = playback.shown
  const over = known.ending !== null
  const rivalGone = rematch?.rival === 'gone' || (rematch !== null && rematch.matchId !== null && !wanted)
  const asking = over && wanted && !rivalGone

  const { pending, send, retry } = useCommand(initial.id, ({ match: next, failure, type, expectedRevision }) => {
    if (signedOut(failure)) router.refresh()
    if (next) setPlayback(now => receive(now, next))
    // Süre denetimini ekran kendisi ister, reddi oyuncuyu ilgilendirmez.
    if (failure && type !== 'checkTimeout') setRefused({ failure, revision: next?.revision ?? expectedRevision })
  })

  function takeRematch(next: Rematch) {
    setRematch(next)
    if (wanted && next.matchId) router.replace(`/mac/${next.matchId}`)
  }

  const feed = useFeed<Partial<MatchNews> & { failure: Failure | null }>({
    topic: { type: 'match', id: initial.id },
    live,
    everyMs: over ? (rivalGone ? null : livePolicy.waitMs) : 'player' in known.state && known.state.player === known.seat ? livePolicy.ownTurnMs : livePolicy.fastMs,
    isNews: notice => (notice.type === 'match' ? notice.id === initial.id && notice.revision > known.revision : notice.type === 'rematch' && notice.id === initial.id),
    onHealth: online => {
      setOffline(!online)
      if (online) retry()
    },
    load: async () => {
      // İstek yalnız bu ekran açıkken tazelenir. Masadan kalkan oyuncu yeni maça alınmaz.
      const { data, failure } = asking
        ? await call<MatchNews>('POST', `${path}/rematch`, { accept: true }, TIMEOUT_MS)
        : await call<MatchNews>('GET', `${path}?after=${known.revision}`, undefined, TIMEOUT_MS)
      return unanswered(failure) ? null : { ...data, failure }
    },
    apply: (news, resumed) => {
      if (signedOut(news.failure)) return router.refresh()
      const { match: next, events, revision, remainingMs = null } = news
      if (next) setPlayback(now => receive(now, next, events, resumed))
      else if (resumed) setPlayback(now => (now.next.length > 0 ? skip(now) : now))
      if (news.rematch) takeRematch(news.rematch)
      if (asking) feed.expect(RENEW_VOTE_MS)
      else if (remainingMs === 0 && revision !== undefined) send({ type: 'checkTimeout' }, revision)
      else feed.expect(remainingMs)
    },
  })

  // Süre dolunca en geç o anda sorulur, kanal açıkken de.
  const { revision: knownRevision } = known
  const watchClock = useEffectEvent(() => { if (known.remainingMs) feed.expect(known.remainingMs) })
  useEffect(() => watchClock(), [knownRevision])

  // Hareketin bittiği haberi gelmezse sıradaki kareler oyuncunun süresini yemesin.
  const { shown } = playback
  const queued = playback.next.length > 0
  useEffect(() => {
    if (!queued) return
    const timer = setTimeout(() => setPlayback(now => (now.shown === shown ? skip(now) : now)), FRAME_LIMIT_MS)
    return () => clearTimeout(timer)
  }, [shown, queued])

  async function vote(accept: boolean) {
    const { data } = await call<{ rematch: Rematch }>('POST', `${path}/rematch`, { accept }, TIMEOUT_MS)
    if (!data.rematch) return
    setRematch(data.rematch)
    if (accept && data.rematch.matchId) router.replace(`/mac/${data.rematch.matchId}`)
    else feed.expect(RENEW_VOTE_MS)
  }

  const problem = offline ? t('baglantiKoptu') : refused?.revision === known.revision ? failureText(refused.failure) : null
  const rematchText = rivalGone ? 'rovansYok' : wanted ? 'rovansBekliyor' : rematch?.rival === 'accepted' ? 'rovansKabul' : 'rovans'
  return (
    <MatchTable
      id={match.id}
      state={match.state}
      revision={match.revision}
      roll={match.roll}
      notice={match.last?.type === 'roll' && match.state.phase === 'roll' ? 'pas' : null}
      viewer={match.seat}
      seats={[match.seat]}
      players={match.players}
      announce={announce}
      ending={match.ending}
      waiting={pending === 'roll' && !offline}
      sending={pending === 'submitTurn'}
      offline={offline}
      still={playback.still}
      onSettled={() => setPlayback(settle)}
      problem={problem}
      onRoll={() => {
        setRefused(null)
        send({ type: 'roll' }, known.revision)
      }}
      onSubmit={steps => {
        setRefused(null)
        send({ type: 'submitTurn', steps }, known.revision)
      }}
      after={(
        <>
          {/* Düğmenin yazısı değişince ekran okuyucu susar, rakibin yanıtı ayrıca duyurulur. */}
          <span role="status" className={styles.spoken}>{rematchText !== 'rovans' && t(rematchText)}</span>
          <Button
            tone="ikincil"
            onClick={() => {
              void vote(false)
              router.push('/')
            }}
          >
            {t('lobiyeDon')}
          </Button>
          <Button
            tone="ana"
            disabled={wanted || rivalGone}
            onClick={() => {
              setWanted(true)
              void vote(true)
            }}
          >
            {t(rematchText)}
          </Button>
        </>
      )}
    />
  )
}
