import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { inviteLeft, type Alert, type Alerts, type FriendAnswer, type LobbyNews } from '@/friends'
import { livePolicy } from '@/live/policy'
import { lobbyPolicy } from '@/lobby-policy'
import type { Place } from '@/play/match-view'
import { call, signedOut, unanswered, type Failure } from '../api'
import { endSession } from '../session-notes'
import { useFeed } from '../use-feed'
import { keepRoomCode } from './stores'

type Reply = LobbyNews & { code: string | null }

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
  /** İlk kapanacak davetin cihazdaki bitiş anı. */
  const inviteEnd = useRef<number | null>(null)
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

  function takeAlerts(next: readonly Alert[]) {
    setAlerts(next)
    const left = inviteLeft(next)
    inviteEnd.current = left === null ? null : Date.now() + left
  }

  /** Kuyrukta en geç kaydın yenilenme anında, odada ve gelen davette sürenin sonunda sorulur. Bildirim kanalı açıkken de geçerlidir. */
  function nextCheck(at: Place): number | null {
    const own = at.kind === 'queue' ? Math.max(1_000, at.remainingMs - RENEW_MS) : at.kind === 'room' ? at.remainingMs : null
    const invite = inviteEnd.current === null ? null : Math.max(0, inviteEnd.current - Date.now())
    return own === null ? invite : Math.min(own, invite ?? own)
  }

  const feed = useFeed({
    topic: { type: 'place' },
    live,
    // Davet beş dakika geçerlidir. Bildirim kanalı hiç yoksa boştaki ekran da seyrek sorar.
    everyMs: entering ? null : waiting ? livePolicy.waitMs : live ? null : livePolicy.checkMs,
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
      if (news && alertsStarted === alertChanges.current) takeAlerts(news)
      if (started !== changes.current || entering) return
      if (!next) {
        if (signedOut(failed)) leaveForLogin()
        else if (waiting) setFailure(failed)
        return
      }
      if (confirmed.current && waiting && next.kind === 'match') return enter(next.id)
      if (confirmed.current && waiting && next.kind === 'idle') setFailure({ key: place.kind === 'queue' ? 'beklemeBitti' : place.kind === 'room' && place.guest ? 'cagriBitti' : 'davetBitti' })
      else if (waiting) setFailure(null)
      confirmed.current = true
      setPlace(next)
      feed.expect(nextCheck(next))
    },
  })

  /** Oyuncunun isteği. Yanıttaki yer kesindir: iptal ederken maç başladıysa masaya geçilir. `quiet` isteğin hatasını onu açan kutu gösterir. */
  async function change(method: 'POST' | 'PUT' | 'DELETE', path: '/api/lobby' | `/api/lobby/${string}`, body?: { code: string } | { ad: string }, quiet = false): Promise<Failure | null> {
    if (busy || entering) return null
    changes.current++
    alertChanges.current++
    setBusy(true)
    setFailure(null)
    const { data, failure: failed } = await call<Reply>(method, path, body)
    // Sürmekte olan maç yüzünden reddedildiyse ekran o maçı göstersin.
    const { place: next, alerts: news } = failed?.key === 'macVar' ? (await call<Reply>('GET', '/api/lobby')).data : data
    changes.current++
    alertChanges.current++
    confirmed.current = true
    setBusy(false)
    if (!quiet) setFailure(failed)
    if (signedOut(failed)) leaveForLogin()
    if (news) takeAlerts(news)
    // Kapanmış davetin satırı kalksın.
    else if (quiet && failed) feed.resync()
    if (next?.kind === 'room' && data.code) keepRoomCode(next.id, data.code)
    // Süren maçı olan oyuncu lobide daveti reddedince masaya çekilmez.
    if (next?.kind === 'match' && !failed && place.kind !== 'match') enter(next.id)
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
    if (next) takeAlerts(next)
    return failed
  }

  return {
    place, failure, busy, entering, enter,
    bell: {
      alerts,
      accept: (id: string) => answerAlert('PUT', `/api/arkadaslar/${id}`),
      remove: (id: string) => answerAlert('DELETE', `/api/arkadaslar/${id}`),
      seen: () => void answerAlert('PUT', '/api/bildirimler'),
      answerInvite: (id: string, accept: boolean) => change(accept ? 'PUT' : 'DELETE', `/api/lobby/invite/${id}`, undefined, true),
    },
    search: () => change('POST', '/api/lobby/queue'),
    openRoom: () => change('POST', '/api/lobby/room'),
    join: (code: string) => change('POST', '/api/lobby/join', { code }),
    invite: (name: string) => change('POST', '/api/lobby/invite', { ad: name }, true),
    cancel: () => change('DELETE', '/api/lobby'),
    fail: setFailure,
  }
}
