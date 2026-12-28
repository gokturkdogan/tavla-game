'use client'

import { localeNames, locales } from '@/i18n/locale'
import { ortak } from '@/i18n/messages/ortak'
import styles from './language-switch.module.css'
import { useLocale, useText } from './locale-provider'

export function LanguageSwitch() {
  const { locale, chooseLocale } = useLocale()
  const t = useText(ortak)
  return (
    <div className={styles.languages} role="group" aria-label={t('dil')}>
      {locales.map(option => (
        <button
          key={option}
          type="button"
          lang={option}
          className={styles.language}
          aria-pressed={option === locale}
          onClick={() => chooseLocale(option)}
        >
          <span>{localeNames[option]}</span>
        </button>
      ))}
    </div>
  )
}
