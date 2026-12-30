import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import type { Alert, Alerts, FriendAnswer } from '@/friends'
import { livePolicy } from '@/live/policy'
import { lobbyPolicy } from '@/lobby-policy'
import type { Place } from '@/play/match-view'
import { call, signedOut, unanswered, type Failure } from '../api'
import { endSession } from '../session-notes'
import { useFeed } from '../use-feed'
import { keepRoomCode } from './stores'

type Reply = Alerts & { place: Place; code: string | null }

/** Kuyruk kaydının ömrü bunun altına inince yenilenir. Bir iki kayıp istek bekleyişi düşürmez. */
const RENEW_MS = lobbyPolicy.queueSeconds * 1000 * 2 / 3
const TIMEOUT_MS = 8_000

/** Oyuncunun yerini ve bildirimlerini sunucuyla eşit tutar. Karar her zaman sunucunundur, ekran yalnız geleni gösterir. */
export function useLobby(initial: Place, initialAlerts: readonly Alert[], live: boolean) {
  const router = useRouter()
  const [place, setPlace] = useState(initial)
  const [alerts, setAlerts] = useState(initialAlerts)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [busy, setBusy] = useState(false)
  const [entering, setEntering] = useState(false)
  /** Her yer değişikliğinde artar. Daha önce yola çıkmış sorgunun yanıtı yeni yeri ezmez. */
  const changes = useRef(0)
  /** Bildirime verilen her yanıtta artar, aynı işi bildirim listesi için yapar. */
  const alertChanges = useRef(0)
  /** Geri tuşuyla dönülen sayfa eski yeri taşıyabilir. İlk yanıt gelene kadar ondan sonuç çıkarılmaz. */
  const confirmed = useRef(false)
  const waiting = place.kind === 'queue' || place.kind === 'room'

  function leaveForLogin() {
    endSession()
    router.refresh()
  }

  function enter(id: string) {
    setEntering(true)
    router.push(`/mac/${id}`)
  }

  /** Kuyrukta en geç kaydın yenilenme anında, odada davetin sonunda sorulur. Bildirim kanalı açıkken de geçerlidir. */
  const nextCheck = (at: Place) =>
    (at.kind === 'queue' ? Math.max(1_000, at.remainingMs - RENEW_MS) : at.kind === 'room' ? at.remainingMs : null)

  const feed = useFeed({
    topic: { type: 'place' },
    live,
    everyMs: waiting && !entering ? livePolicy.waitMs : null,
    isNews: () => !entering,
    onHealth: health => { if (health === 'lost' && waiting) setFailure({ key: 'baglanti' }) },
    load: async () => {
      const [started, alertsStarted] = [changes.current, alertChanges.current]
      const renew = place.kind === 'queue' && place.remainingMs <= RENEW_MS + 1_000
      const { data, failure: failed } = await (renew ? call<Reply>('PUT', '/api/lobby/queue', undefined, TIMEOUT_MS) : call<Reply>('GET', '/api/lobby', undefined, TIMEOUT_MS))
      return unanswered(failed) ? null : { started, alertsStarted, next: data.place, news: data.alerts, failed }
    },
    apply: ({ started, alertsStarted, next, news, failed }) => {
      // Bildirimler yerden bağımsızdır. Kaydı yenileyen yanıt onları taşımaz.
      if (news && alertsStarted === alertChanges.current) setAlerts(news)
      if (started !== changes.current || entering) return
      if (!next) {
        if (signedOut(failed)) leaveForLogin()
        else if (waiting) setFailure(failed)
        return
      }
      if (confirmed.current && waiting && next.kind === 'match') return enter(next.id)
      if (confirmed.current && waiting && next.kind === 'idle') setFailure({ key: place.kind === 'queue' ? 'beklemeBitti' : 'davetBitti' })
      else if (waiting) setFailure(null)
      confirmed.current = true
      setPlace(next)
      feed.expect(nextCheck(next))
    },
  })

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
    if (signedOut(failed)) leaveForLogin()
    if (next?.kind === 'room' && data.code) keepRoomCode(next.id, data.code)
    if (next?.kind === 'match' && !failed) enter(next.id)
    else if (next) {
      setPlace(next)
      feed.expect(nextCheck(next))
    }
    return failed
  }

  /** Zil panelindeki eylem. Yanıt listenin son halini taşır. */
  async function answerAlert(method: 'PUT' | 'DELETE', path: '/api/bildirimler' | `/api/arkadaslar/${string}`): Promise<Failure | null> {
    alertChanges.current++
    const { data, failure: failed } = await call<Alerts & FriendAnswer>(method, path)
    alertChanges.current++
    if (signedOut(failed)) leaveForLogin()
    const next = data.alerts ?? data.book?.alerts
    if (next) setAlerts(next)
    return failed
  }

  return {
    place, failure, busy, entering, enter,
    bell: {
      alerts,
      accept: (id: string) => answerAlert('PUT', `/api/arkadaslar/${id}`),
      remove: (id: string) => answerAlert('DELETE', `/api/arkadaslar/${id}`),
      seen: () => void answerAlert('PUT', '/api/bildirimler'),
    },
    search: () => change('POST', '/api/lobby/queue'),
    openRoom: () => change('POST', '/api/lobby/room'),
    join: (code: string) => change('POST', '/api/lobby/join', { code }),
    cancel: () => change('DELETE', '/api/lobby'),
    fail: setFailure,
  }
}
