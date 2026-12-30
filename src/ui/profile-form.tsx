'use client'

import { useRef, useState, type FormEvent } from 'react'
import type { AvatarId } from '@/avatars'
import { avatarNames } from '@/i18n/avatar-names'
import type { Locale } from '@/i18n/locale'
import { profil } from '@/i18n/messages/profil'
import { cleanName, nameError, nameLength } from '@/profile-name'
import type { Failure } from './api'
import { Avatar } from './avatar'
import { Button } from './button'
import { Field } from './field'
import { useLocale, useText } from './locale-provider'
import styles from './profile-form.module.css'

export type ProfileInput = { name: string; avatar: AvatarId; locale: Locale }
export type ProfileActions = {
  save: (profile: ProfileInput) => Promise<Failure | null>
  signOut: () => Promise<Failure | null>
}
export type ProfileStart = { readonly name: string; readonly avatar: AvatarId }

/** Ad, avatar ve çıkış. Kaydedince seçili dil de profile yazılır. */
export function ProfileForm({ initial, avatars, submitText, save, signOut }: ProfileActions & { initial: ProfileStart; avatars: readonly AvatarId[]; submitText: string }) {
  const t = useText(profil)
  const { locale } = useLocale()
  const [avatar, setAvatar] = useState(initial.avatar)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const name = cleanName(input.current!.value)
    const problem = nameError(name)
    if (problem) return fail({ key: problem })
    await run(() => save({ name, avatar, locale }))
  }

  /** Başarıda ekran değişene kadar düğmeler kapalı kalır. */
  async function run(work: () => Promise<Failure | null>) {
    setPending(true)
    const failed = await work()
    if (!failed) return
    setPending(false)
    fail(failed)
  }

  function fail(next: Failure) {
    setFailure(next)
    input.current!.focus()
  }

  return (
    <>
      <form method="post" className={styles.form} onSubmit={submit} noValidate>
        <Field
          ref={input}
          label={t('ad')}
          failure={failure}
          hint={t('adKural')}
          type="text"
          name="ad"
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="done"
          maxLength={2 * nameLength.max}
          defaultValue={initial.name}
          onChange={() => setFailure(null)}
        />
        <fieldset className={styles.avatars}>
          <legend>{t('avatar')}</legend>
          {avatars.map(id => (
            <label key={id} className={styles.avatar}>
              <input type="radio" name="avatar" value={id} checked={id === avatar} onChange={() => setAvatar(id)} aria-label={avatarNames[locale][id]} />
              <Avatar id={id} name="" size={64} />
            </label>
          ))}
        </fieldset>
        <Button tone="ana" type="submit" disabled={pending}>{submitText}</Button>
      </form>
      <Button tone="ikincil" disabled={pending} onClick={() => run(signOut)}>{t('cikis')}</Button>
    </>
  )
}
