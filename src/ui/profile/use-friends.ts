import { useRef, useState } from 'react'
import { inviteLeft, type Alerts, type FriendAnswer, type FriendBook, type LobbyNews } from '@/friends'
import { livePolicy } from '@/live/policy'
import type { AnswerInvite } from '../alerts/invite-banner'
import { call, signedOut, unanswered, type Failure } from '../api'
import { useFeed } from '../use-feed'
import type { FriendActions } from './friends'

const TIMEOUT_MS = 8_000

type Options = { live: boolean; onSignedOut: () => void; /** Kabul edilen davetin maçı. */ onMatch: (id: string) => void }
type FriendsState = FriendActions & { book: FriendBook; take: (book: FriendBook) => void; seen: () => void; answerInvite: AnswerInvite }

/** Arkadaş listesini ve bildirimleri sunucuyla eşit tutar. Her yanıt listenin tamamını getirir, bildirim gelince yeniden okunur. */
export function useFriends(initial: FriendBook, { live, onSignedOut, onMatch }: Options): FriendsState {
  const [book, setBook] = useState(initial)
  /** Her değişiklikte artar. Daha önce yola çıkmış okuma yeni listeyi ezmez. */
  const changes = useRef(0)

  function take(next: FriendBook) {
    changes.current++
    show(next)
  }

  /** Yanıt yeni gelmiştir, davetlerin kalan süresi doğrudur. */
  function show(next: FriendBook) {
    setBook(next)
    feed.expect(inviteLeft(next.alerts))
  }

  const feed = useFeed({
    topic: { type: 'place' },
    live,
    // Bildirim kanalı hiç yoksa gelen davet seyrek sorguyla görülür.
    everyMs: live ? null : livePolicy.checkMs,
    isNews: notice => notice.type === 'friend',
    onHealth: () => {},
    load: async () => {
      const started = changes.current
      const { data, failure } = await call<FriendBook>('GET', '/api/arkadaslar', undefined, TIMEOUT_MS)
      return unanswered(failure) ? null : { started, next: failure ? null : data as FriendBook, failure }
    },
    apply: ({ started, next, failure }) => {
      if (signedOut(failure)) return onSignedOut()
      if (next && started === changes.current) show(next)
    },
  })

  async function change(method: 'POST' | 'PUT' | 'DELETE', path: `/api/arkadaslar${string}`, body?: { ad: string }): ReturnType<FriendActions['ask']> {
    changes.current++
    const { data, failure } = await call<FriendAnswer>(method, path, body)
    if (signedOut(failure)) onSignedOut()
    if (failure || !data.bond || !data.book) return { bond: null, failure: failure ?? { key: 'beklenmeyen' } satisfies Failure }
    take(data.book)
    return { bond: data.bond, failure: null }
  }

  /** Süresi dolan veya geri çekilen davette liste yeniden okunur, satırı kalkar. */
  const answerInvite: AnswerInvite = async (id, accept) => {
    changes.current++
    const { data: { place, alerts }, failure } = await call<LobbyNews>(accept ? 'PUT' : 'DELETE', `/api/lobby/invite/${id}`)
    changes.current++
    if (signedOut(failure)) onSignedOut()
    if (alerts) setBook(now => ({ ...now, alerts }))
    else feed.resync()
    if (accept && place?.kind === 'match') onMatch(place.id)
    return failure
  }

  /** Panel açıldı, kabul haberleri görüldü. */
  async function seen() {
    changes.current++
    const { data: { alerts }, failure } = await call<Alerts>('PUT', '/api/bildirimler')
    changes.current++
    if (signedOut(failure)) onSignedOut()
    if (alerts) setBook(now => ({ ...now, alerts }))
  }

  return {
    book, take, answerInvite,
    seen: () => void seen(),
    ask: name => change('POST', '/api/arkadaslar', { ad: name }),
    accept: async id => (await change('PUT', `/api/arkadaslar/${id}`)).failure,
    remove: async id => (await change('DELETE', `/api/arkadaslar/${id}`)).failure,
  }
}
