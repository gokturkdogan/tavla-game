'use client'

import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { avatarIds, type AvatarId } from '@/avatars'
import { avatarNames } from '@/i18n/avatar-names'
import type { Locale } from '@/i18n/locale'
import { profil } from '@/i18n/messages/profil'
import { cleanName, nameError, nameLength } from '@/profile-name'
import type { Failure } from './api'
import { Avatar } from './avatar'
import { Button } from './button'
import { Field } from './field'
import { useLocale, useText } from './locale-provider'
import styles from './profile-screen.module.css'
import { Screen } from './screen'
import { SoundMenu } from './sound-menu'
import { useSoundReady } from './use-sound'

export type ProfileInput = { name: string; avatar: AvatarId; locale: Locale }
type Props = {
  initial: { name: string; avatar: AvatarId }
  /** Verilirse var olan profil düzenlenir, yoksa ilk kurulumdur. */
  onBack?: () => void
  save: (profile: ProfileInput) => Promise<Failure | null>
  signOut: () => Promise<Failure | null>
  /** Formun altındaki bölüm. */
  children?: ReactNode
}

/** Ad ve avatar. Dil ve ses tercihleri üst çubuktadır, dil kaydedince profile de yazılır. */
export function ProfileScreen({ initial, onBack, save, signOut, children }: Props) {
  const t = useText(profil)
  const { locale } = useLocale()
  const [avatar, setAvatar] = useState(initial.avatar)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useSoundReady()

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
    <Screen title={t(onBack ? 'duzenleBaslik' : 'kurBaslik')} text={t('kurAciklama')} picture={false} profile={<SoundMenu />}>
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
          {avatarIds.map(id => (
            <label key={id} className={styles.avatar}>
              <input type="radio" name="avatar" value={id} checked={id === avatar} onChange={() => setAvatar(id)} aria-label={avatarNames[locale][id]} />
              <Avatar id={id} name="" size={64} />
            </label>
          ))}
        </fieldset>
        <Button tone="ana" type="submit" disabled={pending}>{t(onBack ? 'kaydet' : 'devam')}</Button>
      </form>
      <div className={styles.more}>
        {onBack && <Button tone="ikincil" disabled={pending} onClick={onBack}>{t('geri')}</Button>}
        <Button tone="ikincil" disabled={pending} onClick={() => run(signOut)}>{t('cikis')}</Button>
      </div>
      {children}
    </Screen>
  )
}
