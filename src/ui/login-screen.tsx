'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import { giris } from '@/i18n/messages/giris'
import { hata, type ErrorKey } from '@/i18n/messages/hata'
import { Button } from './button'
import { useText } from './locale-provider'
import styles from './login-screen.module.css'
import { Screen } from './screen'

/** Girişin e-posta adımı. Hata anahtar olarak tutulur, dil değişince metni de değişir. */
export function LoginScreen({ onSubmit }: { onSubmit: (email: string) => void }) {
  const t = useText(giris)
  const errorText = useText(hata)
  const [error, setError] = useState<ErrorKey | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  function submit(event: FormEvent) {
    event.preventDefault()
    const { value, validity } = input.current!
    if (validity.valid) return onSubmit(value.trim())
    setError(validity.valueMissing ? 'epostaBos' : 'epostaGecersiz')
    input.current!.focus()
  }

  return (
    <Screen title={t('baslik')} text={t('aciklama')}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <label htmlFor={id}>{t('eposta')}</label>
        <input
          ref={input}
          id={id}
          className={styles.input}
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          enterKeyHint="send"
          required
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-hata` : undefined}
          onChange={() => setError(null)}
        />
        <p id={`${id}-hata`} className={styles.error} role="alert">{error && errorText(error)}</p>
        <Button tone="ana" type="submit">{t('kodGonder')}</Button>
      </form>
    </Screen>
  )
}
