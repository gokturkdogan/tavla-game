'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import type { Step } from '@/game'
import { mac } from '@/i18n/messages/mac'
import { lobbyPolicy } from '@/lobby-policy'
import type { MatchView, Rematch } from '@/play/match-view'
import { call, newId, signedOut, useFailureText, type Failure } from '../api'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { usePoll } from '../use-poll'
import { MatchTable } from './match-table'
import styles from './match-table.module.css'

type Intent = { type: 'roll' | 'checkTimeout' } | { type: 'submitTurn'; steps: readonly Step[] }

/** Yanıtı kaybolan komut aynı kimlikle yeniden gönderilir, sunucu ikinci kez uygulamaz. */
const ATTEMPTS = 3
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** İki cihazlı maç. Ekran kararı sunucuya bırakır, düzenli sorguyla yalnız daha yeni sürümü gösterir. */
export function OnlineMatch({ initial, initialRematch }: { initial: MatchView; initialRematch: Rematch | null }) {
  const t = useText(mac)
  const failureText = useFailureText()
  const router = useRouter()
  const [match, setMatch] = useState(initial)
  const [rematch, setRematch] = useState(initialRematch)
  const [wanted, setWanted] = useState(initialRematch?.accepted ?? false)
  const [sending, setSending] = useState<Intent['type'] | null>(null)
  const [refused, setRefused] = useState<{ failure: Failure; revision: number } | null>(null)
  const [offline, setOffline] = useState(false)
  const [announce] = useState(initial.last?.type === 'opening' && !initial.ending)
  const busy = useRef(false)
  const path = `/api/matches/${initial.id}` as const

  const over = match.ending !== null
  const rivalGone = rematch?.rival === 'gone' || (rematch !== null && rematch.matchId !== null && !wanted)

  const receive = (next: MatchView | undefined) => {
    if (next) setMatch(now => (next.revision > now.revision ? next : now))
  }

  async function command(intent: Intent, revision = match.revision) {
    if (busy.current) return
    busy.current = true
    setSending(intent.type)
    setRefused(null)
    const body = { ...intent, commandId: newId(), expectedRevision: revision }
    for (let attempt = 1; ; attempt++) {
      const { data, failure } = await call<{ match: MatchView }>('POST', `${path}/commands`, body)
      const unanswered = failure?.key === 'baglanti' || failure?.key === 'beklenmeyen'
      if (unanswered && attempt < ATTEMPTS) {
        await pause(attempt * 700)
        continue
      }
      if (signedOut(failure)) router.refresh()
      receive(data.match)
      // Süre denetimini ekran kendisi ister, reddi oyuncuyu ilgilendirmez.
      if (failure && intent.type !== 'checkTimeout') setRefused({ failure, revision: data.match?.revision ?? revision })
      break
    }
    busy.current = false
    setSending(null)
  }

  async function vote(accept: boolean) {
    const { data } = await call<{ rematch: Rematch }>('POST', `${path}/rematch`, { accept })
    if (!data.rematch) return
    setRematch(data.rematch)
    if (accept && data.rematch.matchId) router.replace(`/mac/${data.rematch.matchId}`)
  }

  usePoll(async () => {
    // İstek yalnız bu ekran açıkken tazelenir. Masadan kalkan oyuncu yeni maça alınmaz.
    if (over && wanted && !rivalGone) return vote(true)
    const { data, failure } = await call<{ match: MatchView; rematch: Rematch | null }>('GET', path)
    if (signedOut(failure)) return router.refresh()
    setOffline(failure?.key === 'baglanti')
    receive(data.match)
    if (data.rematch) setRematch(data.rematch)
    if (data.match?.remainingMs === 0) await command({ type: 'checkTimeout' }, data.match.revision)
  }, over && rivalGone ? null : lobbyPolicy.pollMs)

  const failure = refused?.revision === match.revision ? refused.failure : offline ? { key: 'baglanti' as const } : null
  const rematchText = rivalGone ? 'rovansYok' : wanted ? 'rovansBekliyor' : rematch?.rival === 'accepted' ? 'rovansKabul' : 'rovans'
  return (
    <MatchTable
      id={match.id}
      state={match.state}
      roll={match.roll}
      notice={match.last?.type === 'roll' && match.state.phase === 'roll' ? 'pas' : null}
      viewer={match.seat}
      seats={[match.seat]}
      players={match.players}
      announce={announce}
      ending={match.ending}
      waiting={sending === 'roll'}
      sending={sending === 'submitTurn'}
      problem={failure && failureText(failure)}
      onRoll={() => command({ type: 'roll' })}
      onSubmit={steps => command({ type: 'submitTurn', steps })}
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
