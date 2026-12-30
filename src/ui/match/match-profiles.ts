import type { Bond, FriendAnswer, FriendBook, Profiles } from '@/friends'
import type { Standings } from '@/play/match-view'
import { call, signedOut, type Failure } from '../api'

type Failed = { readonly failure: Failure | null }
export type ProfilesAnswer = Failed & { readonly standings: Standings | null; readonly bond: Bond | null }

/** Profil kutusunun sunucusu. */
export type ProfileSource = {
  readonly load: () => Promise<ProfilesAnswer>
  /** Rakibe istek gönderir, onun isteği bekliyorsa kabul eder. */
  readonly befriend: () => Promise<Failed & { readonly bond: Bond | null }>
}

const TIMEOUT_MS = 8_000
const unexpected: Failure = { key: 'beklenmeyen' }

/** Süren ve biten maçta aynıdır. Rakip maçtan bulunur, kimliği tarayıcıya hiç gelmez. */
export function matchProfiles(id: string, onSignedOut: () => void, onBook?: (book: FriendBook) => void): ProfileSource {
  return {
    async load() {
      const { data: { standings, bond }, failure } = await call<Profiles>('GET', `/api/matches/${id}/players`, undefined, TIMEOUT_MS)
      if (signedOut(failure)) onSignedOut()
      return standings ? { standings, bond: bond ?? null, failure: null } : { standings: null, bond: null, failure: failure ?? unexpected }
    },
    async befriend() {
      const { data: { bond, book }, failure } = await call<FriendAnswer>('POST', '/api/arkadaslar', { mac: id }, TIMEOUT_MS)
      if (signedOut(failure)) onSignedOut()
      if (book) onBook?.(book)
      return bond ? { bond, failure: null } : { bond: null, failure: failure ?? unexpected }
    },
  }
}
