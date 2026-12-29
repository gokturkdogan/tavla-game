'use client'

import { useState, type ComponentProps } from 'react'
import { giris } from '@/i18n/messages/giris'
import { Field } from './field'
import { useText } from './locale-provider'
import styles from './password-field.module.css'

/** Şifre alanı. Telefonda ikinci kez yazdırmak yerine yazılan gösterilebilir. */
export function PasswordField(props: Omit<ComponentProps<typeof Field>, 'type' | 'inside' | 'name'>) {
  const t = useText(giris)
  const [shown, setShown] = useState(false)
  return (
    <Field
      {...props}
      type={shown ? 'text' : 'password'}
      name="sifre"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      inside={
        <button type="button" className={styles.show} aria-label={t(shown ? 'gizle' : 'goster')} onClick={() => setShown(value => !value)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
            <circle cx="12" cy="12" r="3" />
            {shown && <path d="m4 4 16 16" />}
          </svg>
        </button>
      }
    />
  )
}
