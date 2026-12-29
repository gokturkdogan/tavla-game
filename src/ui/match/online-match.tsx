'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Color } from '@/game'
import { mac } from '@/i18n/messages/mac'
import type { Health } from '@/live/feed'
import { livePolicy } from '@/live/policy'
import { createTurnClock } from '@/live/turn-clock'
import { alreadyHeard, hearSays, saidCount } from '@/play/hearing'
import { ordersOf, type MatchNews, type MatchView, type Rematch, type Say, type Serving, type Standings, type Treat } from '@/play/match-view'
import { latest, receive, settle, skip, startPlayback } from '@/play/playback'
import { SAY_GAP_MS, type SayId } from '@/says'
import type { TreatId } from '@/shop'
import { call, newId, signedOut, unanswered, useFailureText, type Failure } from '../api'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { endSession, justSignedIn } from '../session-notes'
import { Spoken } from '../spoken'
import { useFeed } from '../use-feed'
import { MatchMenu } from './match-menu'
import { MatchTable } from './match-table'
import type { StandingsAnswer } from './player-sheet'
import { TalkMenu } from './talk-menu'
import { TreatMenu } from './treat-menu'
import { useCommand } from './use-command'

const TIMEOUT_MS = 8_000
/** Rövanş isteği on saniye taze kalır, bundan önce yenilenir. */
const RENEW_VOTE_MS = 4_000
/** Görünen kare bu sürede bitmezse sıradakiler beklemez. Yavaş telefonda bir atış ve dört pul bunun yarısını sürer. */
const FRAME_LIMIT_MS = 8_000
/** Sırada başka kare olsa da pas bu kadar okunur. */
const PASS_MS = 1_200

/**
 * İki cihazlı maç. Kararı sunucu verir, ekran gelen sürümleri sırayla gösterir. Aynı akış kanal açıkken bildirimle,
 * değilken düzenli sorguyla beslenir.
 */
export function OnlineMatch({ initial, initialRematch, initialGold, live }: { initial: MatchView; initialRematch: Rematch | null; initialGold: number; live: boolean }) {
  const t = useText(mac)
  const failureText = useFailureText()
  const router = useRouter()
  const [playback, setPlayback] = useState(() => startPlayback(initial))
  const [rematch, setRematch] = useState(initialRematch)
  const [wanted, setWanted] = useState(initialRematch?.accepted ?? false)
  const [refused, setRefused] = useState<{ failure: Failure; revision: number } | null>(null)
  const [health, setHealth] = useState<Health>('ok')
  const [clock] = useState(() => createTurnClock())
  /** Yanıtı gelmiş son sürüm. Ekran çizilmeden gelen gecikmiş yanıt da bununla ayırt edilir. */
  const newest = useRef(initial.revision)
  const [treats, setTreats] = useState(initial.treats)
  const [heard, setHeard] = useState(() => alreadyHeard(initial.says))
  const [gold, setGold] = useState(initialGold)
  /** Yanıtı gelmeyen sipariş aynı kimlikle yinelenir, altın iki kez alınmaz. */
  const unsure = useRef<{ item: TreatId; gift: boolean; commandId: string } | null>(null)
  /** Sayfa yenilense de bekleme sürer. */
  const [wait] = useState(() => {
    const own = initial.says.find(({ seat }) => seat === initial.seat)
    return own ? Math.max(0, Math.ceil((SAY_GAP_MS - own.ageMs) / 1000)) : 0
  })
  const [announce] = useState(initial.last?.type === 'opening' && !initial.ending)
  const path = `/api/matches/${initial.id}` as const

  const known = latest(playback)
  const match = playback.shown
  const over = known.ending !== null
  const rivalGone = rematch?.rival === 'gone' || (rematch !== null && rematch.matchId !== null && !wanted)
  const asking = over && wanted && !rivalGone

  /** İkram kaldırılmaz. Daha azını taşıyan yanıt gecikmiştir. */
  const takeTreats = (next: readonly Treat[]) => setTreats(now => (ordersOf(next) > ordersOf(now) ? next : now))

  const takeSays = (next: readonly Say[]) => setHeard(now => hearSays(now, next))

  /** Giriş aynı adreste biter, oyuncu maçına kaldığı yerden döner. */
  function leaveForLogin() {
    endSession()
    router.refresh()
  }

  const { pending, slow, send, retry } = useCommand(initial.id, ({ match: next, failure, type, expectedRevision }) => {
    if (signedOut(failure)) return leaveForLogin()
    if (next) {
      newest.current = Math.max(newest.current, next.revision)
      clock.sync(next.revision, next.remainingMs)
      setPlayback(now => receive(now, next))
      takeTreats(next.treats)
      takeSays(next.says)
    }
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
    isNews: notice => (notice.type === 'match' ? notice.id === initial.id && notice.revision > known.revision : (notice.type === 'rematch' || notice.type === 'treat' || notice.type === 'say') && notice.id === initial.id),
    onHealth: next => {
      setHealth(next)
      if (next === 'ok') retry()
    },
    load: async () => {
      // İstek yalnız bu ekran açıkken tazelenir. Masadan kalkan oyuncu yeni maça alınmaz.
      const { data, failure } = asking
        ? await call<MatchNews>('POST', `${path}/rematch`, { accept: true }, TIMEOUT_MS)
        : await call<MatchNews>('GET', `${path}?after=${known.revision}&ikram=${ordersOf(treats)}&soz=${saidCount(heard)}`, undefined, TIMEOUT_MS)
      return unanswered(failure) ? null : { ...data, failure }
    },
    apply: (news, resumed) => {
      if (signedOut(news.failure)) return leaveForLogin()
      const { match: next, events, revision, remainingMs = null } = news
      const table = next?.treats ?? news.treats
      if (table) takeTreats(table)
      const says = next?.says ?? news.says
      if (says) takeSays(says)
      const current = revision !== undefined && revision >= newest.current
      if (current) {
        newest.current = revision
        clock.sync(revision, remainingMs, resumed)
      }
      if (next) setPlayback(now => receive(now, next, events, resumed))
      else if (resumed) setPlayback(now => (now.next.length > 0 ? skip(now) : now))
      if (news.rematch) takeRematch(news.rematch)
      if (asking) feed.expect(RENEW_VOTE_MS)
      else if (current && remainingMs === 0) send({ type: 'checkTimeout' }, revision)
      else feed.expect(remainingMs)
    },
  })

  // Süre dolunca en geç o anda sorulur, kanal açıkken de.
  const { revision: knownRevision } = known
  const watchClock = useEffectEvent(() => {
    if (known.remainingMs) feed.expect(known.remainingMs)
  })
  useEffect(() => watchClock(), [knownRevision])

  const begin = useEffectEvent(() => {
    clock.sync(initial.revision, initial.remainingMs)
    justSignedIn.write(null)
  })
  useEffect(() => begin(), [])

  // Hareketin bittiği haberi gelmezse sıradaki kareler oyuncunun süresini yemesin.
  const { shown } = playback
  const queued = playback.next.length > 0
  useEffect(() => {
    if (!queued) return
    const timer = setTimeout(() => setPlayback(now => (now.shown === shown ? skip(now) : now)), FRAME_LIMIT_MS)
    return () => clearTimeout(timer)
  }, [shown, queued])

  // Pas kendiliğinden geçer. Rakip hemen atsa da oyuncu nedenini okuyacak kadar durur.
  const passed = match.last?.type === 'roll' && match.state.phase === 'roll'
  const finish = () => setPlayback(now => (now.shown === shown ? settle(now) : now))

  async function vote(accept: boolean) {
    const { data } = await call<Pick<MatchNews, 'rematch' | 'says'>>('POST', `${path}/rematch`, { accept }, TIMEOUT_MS)
    if (data.says) takeSays(data.says)
    if (!data.rematch) return
    setRematch(data.rematch)
    if (accept && data.rematch.matchId) router.replace(`/mac/${data.rematch.matchId}`)
    else feed.expect(RENEW_VOTE_MS)
  }

  async function order(item: TreatId, gift: boolean): Promise<Failure | null> {
    const commandId = unsure.current?.item === item && unsure.current.gift === gift ? unsure.current.commandId : newId()
    unsure.current = { item, gift, commandId }
    const { data, failure } = await call<Serving>('POST', `${path}/treats`, { commandId, item, to: gift ? 'rival' : 'me' }, TIMEOUT_MS)
    if (signedOut(failure)) leaveForLogin()
    if (unanswered(failure)) return failure
    unsure.current = null
    if (data.treats) takeTreats(data.treats)
    if (data.gold !== undefined) setGold(data.gold)
    return failure
  }

  /** Kendi sözü de sunucudan dönünce görünür. Yeni söz için beklenecek saniyeyi döndürür. */
  async function speak(say: SayId): Promise<number> {
    setRefused(null)
    const { data, failure } = await call<Pick<MatchNews, 'says'>>('POST', `${path}/says`, { say }, TIMEOUT_MS)
    if (data.says) takeSays(data.says)
    if (!failure) return SAY_GAP_MS / 1000
    if (signedOut(failure)) leaveForLogin()
    // Kalan süreyi düğme gösterir, ayrıca yazılmaz.
    else if (failure.key !== 'sozErken') setRefused({ failure, revision: newest.current })
    return failure.seconds ?? 0
  }

  async function loadStandings(): Promise<StandingsAnswer> {
    const { data, failure } = await call<{ standings: Standings }>('GET', `${path}/players`, undefined, TIMEOUT_MS)
    if (signedOut(failure)) leaveForLogin()
    return data.standings ? { standings: data.standings, failure: null } : { standings: null, failure: failure ?? { key: 'beklenmeyen' } }
  }

  const turn: Color | null = !over && 'player' in known.state ? known.state.player : null
  const weak = slow || (health === 'weak' && turn !== known.seat)
  const problem = health === 'lost' ? t('baglantiKoptu') : weak ? t('baglantiZayif') : refused?.revision === known.revision ? failureText(refused.failure) : null
  const rematchText = rivalGone ? 'rovansYok' : wanted ? 'rovansBekliyor' : rematch?.rival === 'accepted' ? 'rovansKabul' : 'rovans'
  return (
    <MatchTable
      id={match.id}
      state={match.state}
      revision={match.revision}
      roll={match.roll}
      route={match.path}
      base={match.base}
      scores={match.scores}
      loadStandings={loadStandings}
      gains={match.gains}
      treats={treats}
      heard={heard}
      talk={!rivalGone && <TalkMenu wait={wait} locked={health === 'lost'} onSay={speak} />}
      notice={passed ? 'pas' : null}
      viewer={match.seat}
      seats={[match.seat]}
      players={match.players}
      announce={announce}
      ending={match.ending}
      waiting={pending === 'roll' && health !== 'lost'}
      sending={pending === 'submitTurn'}
      locked={health === 'lost' || pending === 'resign'}
      clock={turn && { seat: turn, time: clock }}
      still={playback.still}
      onSettled={() => { if (passed && !playback.still) setTimeout(finish, PASS_MS); else finish() }}
      problem={problem}
      onRoll={() => {
        setRefused(null)
        send({ type: 'roll' }, known.revision)
      }}
      onSubmit={steps => {
        setRefused(null)
        send({ type: 'submitTurn', steps }, known.revision)
      }}
      menu={(
        <>
          {!over && <TreatMenu gold={gold} treats={treats} seat={known.seat} locked={health === 'lost'} order={order} />}
          <MatchMenu
            over={over}
            mars={known.state.board.off[known.seat] === 0}
            locked={health === 'lost' || pending !== null}
            onLeave={() => router.push('/')}
            onResign={() => {
              setRefused(null)
              send({ type: 'resign' }, known.revision)
            }}
          />
        </>
      )}
      after={(
        <>
          {/* Düğmenin yazısı değişince ekran okuyucu susar, rakibin yanıtı ayrıca duyurulur. */}
          <Spoken live>{rematchText !== 'rovans' && t(rematchText)}</Spoken>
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
