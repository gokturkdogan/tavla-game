'use client'

import { useEffect, useState } from 'react'
import { brand } from '@/brand'
import { localeCookie, locales, type Locale } from '@/i18n/locale'
import { localeNames, messages } from '@/i18n/messages'
import { Emblem } from './emblem'
import styles from './home-screen.module.css'

const oneYear = 60 * 60 * 24 * 365

function saveLocale(locale: Locale) {
  document.cookie = `${localeCookie}=${locale}; path=/; max-age=${oneYear}; samesite=lax`
}

export function HomeScreen({ initialLocale }: { initialLocale: Locale }) {
  const [locale, setLocale] = useState(initialLocale)
  const text = messages[locale]

  // Dil sayfa yenilenmeden değişir, böylece ileride masa ve form durumu korunur.
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = messages[locale].title
  }, [locale])

  function choose(next: Locale) {
    saveLocale(next)
    setLocale(next)
  }

  return (
    <main className={styles.screen}>
      <div className={styles.intro}>
        <Emblem size={112} />
        <h1 className={styles.heading}>{brand.name}</h1>
        <p className={styles.tagline}>{text.tagline}</p>
        <p className={styles.status}>{text.status}</p>
      </div>
      <div className={styles.languages} role="group" aria-label={text.language}>
        {locales.map(option => (
          <button
            key={option}
            type="button"
            lang={option}
            className={styles.language}
            aria-pressed={option === locale}
            onClick={() => choose(option)}
          >
            {localeNames[option]}
          </button>
        ))}
      </div>
    </main>
  )
}
