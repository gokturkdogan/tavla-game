import 'server-only'
import { randomInt } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import { getSessionCookie } from 'better-auth/cookies'
import { freeAvatarIds, type AvatarId } from '@/avatars'
import { localeCookie } from '@/i18n/locale'
import { read } from '@/server/page'
import { cookiePrefix } from './auth'
import { readProfile, type Profile } from './profile'
import { getServices } from './services'

/** `refresh` açıkken sayfa bir kez `POST /api/oturum` çağırır, çünkü sayfa çizilirken çerez yazılamaz. */
export type Member =
  | { readonly status: 'guest' }
  | { readonly status: 'new'; readonly suggestedAvatar: AvatarId; readonly refresh: boolean }
  | { readonly status: 'ready'; readonly userId: string; readonly profile: Profile; readonly refresh: boolean }

/** Sayfayı açan kişi. Aynı istekte bir kez sorgulanır. Oturum çerezi yoksa veritabanına gidilmez. */
export const getMember = cache(async (): Promise<Member> => {
  const requestHeaders = await headers()
  if (!getSessionCookie(requestHeaders, { cookiePrefix })) return { status: 'guest' }
  const found = await read(async () => {
    const { auth, database } = getServices()
    const session = await auth.api.getSession({ headers: requestHeaders })
    return session && { session, profile: await readProfile(database, session.user.id) }
  })
  if (!found) return { status: 'guest' }
  const { session, profile } = found
  const stale = 'needsRefresh' in session && session.needsRefresh === true
  if (!profile) return { status: 'new', suggestedAvatar: freeAvatarIds[randomInt(freeAvatarIds.length)]!, refresh: stale }
  const chosen = (await cookies()).get(localeCookie)?.value
  return { status: 'ready', userId: session.user.id, profile, refresh: stale || (chosen !== undefined && chosen !== profile.locale) }
})
