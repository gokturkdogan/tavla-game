import 'server-only'
import { cookies, headers } from 'next/headers'
import { localeCookie, resolveLocale, type Locale } from '@/i18n/locale'

export async function getRequestLocale(): Promise<Locale> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()])
  return resolveLocale(cookieStore.get(localeCookie)?.value, headerStore.get('accept-language'))
}
