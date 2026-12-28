import 'server-only'
import { cookies, headers } from 'next/headers'
import { isLocale, localeCookie, resolveLocale, type Locale } from '@/i18n/locale'
import { getMember } from './account/member'

/** Cihazda seçilen dil önce gelir, sonra profil dili, en son tarayıcı dili. */
export async function getRequestLocale(): Promise<Locale> {
  const saved = (await cookies()).get(localeCookie)?.value
  if (isLocale(saved)) return saved
  const member = await getMember()
  if (member.status === 'ready') return member.profile.locale
  return resolveLocale(undefined, (await headers()).get('accept-language'))
}
