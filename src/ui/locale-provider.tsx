'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { format, type Args, type Catalog, type Message } from '@/i18n/catalog'
import { localeCookie, type Locale } from '@/i18n/locale'
import { ortak } from '@/i18n/messages/ortak'

const oneYear = 60 * 60 * 24 * 365

const LocaleContext = createContext<{ locale: Locale; chooseLocale: (next: Locale) => void } | null>(null)

/** Kök düzende durur. Dil sayfa yenilenmeden değişir, böylece ekran, form ve maç durumu korunur. */
export function LocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocale] = useState(initialLocale)

  function chooseLocale(next: Locale) {
    document.cookie = `${localeCookie}=${next}; path=/; max-age=${oneYear}; samesite=lax`
    document.documentElement.lang = next
    document.title = ortak[next].baslik
    setLocale(next)
  }

  return <LocaleContext value={{ locale, chooseLocale }}>{children}</LocaleContext>
}

export function useLocale() {
  const context = useContext(LocaleContext)
  if (!context) throw new Error('LocaleProvider eksik.')
  return context
}

/** Ekranın kataloğundan etkin dilde metin verir. Anahtar ve parametreler derlemede denetlenir. */
export function useText<T extends Record<string, Message>>(catalog: Catalog<T>) {
  const { locale } = useLocale()
  return <K extends keyof T>(key: K, ...[values]: Args<T[K]>): string => format(locale, catalog[locale][key], values)
}
