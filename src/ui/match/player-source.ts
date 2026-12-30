import type { Bond, FriendAnswer, FriendBook, Profile } from '@/friends'
import { call, signedOut, type Failure } from '../api'

type Failed = { readonly failure: Failure | null }
export type ProfileAnswer = Failed & { readonly profile: Profile | null }

/** Profil kutusunun sunucusu. */
export type ProfileSource = {
  readonly load: () => Promise<ProfileAnswer>
  /** Oyuncuya istek gönderir, onun isteği bekliyorsa kabul eder. */
  readonly befriend: () => Promise<Failed & { readonly bond: Bond | null }>
}

const TIMEOUT_MS = 8_000
const unexpected: Failure = { key: 'beklenmeyen' }

/** Oyuncu benzersiz adıyla bulunur, kimliği tarayıcıya hiç gelmez. `onBook` istek gidince yenilenen arkadaş listesini alır. */
export function playerSource(name: string, onSignedOut: () => void, onBook?: (book: FriendBook) => void): ProfileSource {
  return {
    async load() {
      const { data: { player, standing, bond }, failure } = await call<Profile>('GET', `/api/oyuncular?ad=${encodeURIComponent(name)}`, undefined, TIMEOUT_MS)
      if (signedOut(failure)) onSignedOut()
      return player && standing ? { profile: { player, standing, bond: bond ?? null }, failure: null } : { profile: null, failure: failure ?? unexpected }
    },
    async befriend() {
      const { data: { bond, book }, failure } = await call<FriendAnswer>('POST', '/api/arkadaslar', { ad: name }, TIMEOUT_MS)
      if (signedOut(failure)) onSignedOut()
      if (book) onBook?.(book)
      return bond ? { bond, failure: null } : { bond: null, failure: failure ?? unexpected }
    },
  }
}
