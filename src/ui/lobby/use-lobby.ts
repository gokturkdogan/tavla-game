import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { lobbyPolicy } from '@/lobby-policy'
import type { Place } from '@/play/match-view'
import { call, signedOut, type Failure } from '../api'
import { usePoll } from '../use-poll'
import { keepRoomCode } from './stores'

type Reply = { place: Place; code: string | null }

/** Kuyruk kaydının ömrü bunun altına inince yenilenir. Bir iki kayıp istek bekleyişi düşürmez. */
const RENEW_MS = lobbyPolicy.queueSeconds * 1000 * 2 / 3

/** Oyuncunun yerini sunucuyla eşit tutar. Karar her zaman sunucunundur, ekran yalnız gelen yeri gösterir. */
export function useLobby(initial: Place) {
  const router = useRouter()
  const [place, setPlace] = useState(initial)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [busy, setBusy] = useState(false)
  const [entering, setEntering] = useState(false)
  /** Her yer değişikliğinde artar. Daha önce yola çıkmış sorgunun yanıtı yeni yeri ezmez. */
  const changes = useRef(0)
  /** Geri tuşuyla dönülen sayfa eski yeri taşıyabilir. İlk yanıt gelene kadar ondan sonuç çıkarılmaz. */
  const confirmed = useRef(false)
  const waiting = place.kind === 'queue' || place.kind === 'room'

  function enter(id: string) {
    setEntering(true)
    router.push(`/mac/${id}`)
  }

  usePoll(async () => {
    const started = changes.current
    const renew = place.kind === 'queue' && place.remainingMs < RENEW_MS
    const { data, failure: failed } = await (renew ? call<Reply>('PUT', '/api/lobby/queue') : call<Reply>('GET', '/api/lobby'))
    if (started !== changes.current) return
    const next = data.place
    if (!next) {
      if (signedOut(failed)) router.refresh()
      else if (waiting) setFailure(failed)
      return
    }
    if (confirmed.current && waiting && next.kind === 'match') return enter(next.id)
    if (confirmed.current && waiting && next.kind === 'idle') setFailure({ key: place.kind === 'queue' ? 'beklemeBitti' : 'davetBitti' })
    else if (waiting) setFailure(null)
    confirmed.current = true
    setPlace(next)
  }, waiting && !entering ? lobbyPolicy.pollMs : null)

  /** Oyuncunun isteği. Yanıttaki yer kesindir: iptal ederken maç başladıysa masaya geçilir. */
  async function change(method: 'POST' | 'DELETE', path: '/api/lobby' | `/api/lobby/${string}`, body?: { code: string }): Promise<Failure | null> {
    if (busy || entering) return null
    changes.current++
    setBusy(true)
    setFailure(null)
    const { data, failure: failed } = await call<Reply>(method, path, body)
    // Sürmekte olan maç yüzünden reddedildiyse ekran o maçı göstersin.
    const next = failed?.key === 'macVar' ? (await call<Reply>('GET', '/api/lobby')).data.place : data.place
    changes.current++
    confirmed.current = true
    setBusy(false)
    setFailure(failed)
    if (signedOut(failed)) router.refresh()
    if (next?.kind === 'room' && data.code) keepRoomCode(next.id, data.code)
    if (next?.kind === 'match' && !failed) enter(next.id)
    else if (next) setPlace(next)
    return failed
  }

  return {
    place, failure, busy, entering, enter,
    search: () => change('POST', '/api/lobby/queue'),
    openRoom: () => change('POST', '/api/lobby/room'),
    join: (code: string) => change('POST', '/api/lobby/join', { code }),
    cancel: () => change('DELETE', '/api/lobby'),
    fail: setFailure,
  }
}
