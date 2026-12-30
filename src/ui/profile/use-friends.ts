import { useRef, useState } from 'react'
import type { Alerts, FriendAnswer, FriendBook } from '@/friends'
import { call, signedOut, unanswered, type Failure } from '../api'
import { useFeed } from '../use-feed'
import type { FriendActions } from './friends'

const TIMEOUT_MS = 8_000

/** Arkadaş listesini ve bildirimleri sunucuyla eşit tutar. Her yanıt listenin tamamını getirir, bildirim gelince yeniden okunur. */
export function useFriends(initial: FriendBook, live: boolean, onSignedOut: () => void): FriendActions & { book: FriendBook; take: (book: FriendBook) => void; seen: () => void } {
  const [book, setBook] = useState(initial)
  /** Her değişiklikte artar. Daha önce yola çıkmış okuma yeni listeyi ezmez. */
  const changes = useRef(0)

  function take(next: FriendBook) {
    changes.current++
    setBook(next)
  }

  useFeed({
    topic: { type: 'place' },
    live,
    everyMs: null,
    isNews: notice => notice.type === 'friend',
    onHealth: () => {},
    load: async () => {
      const started = changes.current
      const { data, failure } = await call<FriendBook>('GET', '/api/arkadaslar', undefined, TIMEOUT_MS)
      return unanswered(failure) ? null : { started, next: failure ? null : data as FriendBook, failure }
    },
    apply: ({ started, next, failure }) => {
      if (signedOut(failure)) return onSignedOut()
      if (next && started === changes.current) setBook(next)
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

  /** Panel açıldı, kabul haberleri görüldü. */
  async function seen() {
    changes.current++
    const { data: { alerts }, failure } = await call<Alerts>('PUT', '/api/bildirimler')
    changes.current++
    if (signedOut(failure)) onSignedOut()
    if (alerts) setBook(now => ({ ...now, alerts }))
  }

  return {
    book, take,
    seen: () => void seen(),
    ask: name => change('POST', '/api/arkadaslar', { ad: name }),
    accept: async id => (await change('PUT', `/api/arkadaslar/${id}`)).failure,
    remove: async id => (await change('DELETE', `/api/arkadaslar/${id}`)).failure,
  }
}
