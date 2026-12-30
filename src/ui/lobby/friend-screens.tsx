'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { davet } from '@/i18n/messages/davet'
import { formatCode, parseCode } from '@/room-code'
import type { Failure } from '../api'
import { Button } from '../button'
import { Field } from '../field'
import { useText } from '../locale-provider'
import { Screen } from '../screen'
import { useSoundReady } from '../use-sound'
import styles from './lobby.module.css'
import { StatusText } from './status-text'

type InviteProps = { code: string; failure?: Failure | null; busy?: boolean; banner?: ReactNode; onJoin: () => void; onDecline: () => void }

/** Bağlantıyla gelen davet. Bağlantıyı açmak yetmez, oyuncu oturmayı kendisi seçer. */
export function InviteScreen({ code, failure = null, busy = false, banner, onJoin, onDecline }: InviteProps) {
  const t = useText(davet)
  useSoundReady()
  return (
    <Screen title={t('cagriBaslik')} text={<StatusText failure={failure}>{t('cagriMetin', { kod: formatCode(code) })}</StatusText>} banner={banner}>
      <Button tone="ana" disabled={busy} onClick={onJoin}>{t('otur')}</Button>
      <Button tone="ikincil" disabled={busy} onClick={onDecline}>{t('vazgec')}</Button>
    </Screen>
  )
}

type FriendProps = {
  failure?: Failure | null
  busy?: boolean
  banner?: ReactNode
  onFailure: (failure: Failure | null) => void
  onCreate: () => void
  onJoin: (code: string) => void
  /** Arkadaş listesine geçer, oradan doğrudan davet edilir. */
  onFriends: () => void
  onBack: () => void
}

/** Davet oluşturma, listeden çağırma ve kodla katılma. Kodla ilgili hata kod alanında, diğerleri başlığın altında görünür. */
export function FriendScreen({ failure = null, busy = false, banner, onFailure, onCreate, onJoin, onFriends, onBack }: FriendProps) {
  const t = useText(davet)
  const [text, setText] = useState('')
  const wrongCode = failure?.key.startsWith('davet') ? failure : null
  useSoundReady()

  function submit(event: FormEvent) {
    event.preventDefault()
    // Kod yerine bağlantının tamamı da yapıştırılabilir.
    const code = parseCode(text.split('#').at(-1)!)
    if (code) onJoin(code)
    else onFailure({ key: 'davetEksik' })
  }

  return (
    <Screen title={t('baslik')} text={<StatusText failure={wrongCode ? null : failure}>{t('aciklama')}</StatusText>} banner={banner}>
      <Button tone="ana" disabled={busy} onClick={onCreate}>{t('olustur')}</Button>
      <form method="post" className={styles.join} onSubmit={submit} noValidate>
        <Field
          label={t('kod')}
          failure={wrongCode}
          type="text"
          name="kod"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={text}
          onChange={event => {
            setText(event.target.value)
            if (failure) onFailure(null)
          }}
        />
        <Button tone="ikincil" type="submit" disabled={busy}>{t('katil')}</Button>
      </form>
      <div className={styles.pair}>
        <Button tone="ikincil" disabled={busy} onClick={onFriends}>{t('arkadasSec')}</Button>
        <Button tone="ikincil" disabled={busy} onClick={onBack}>{t('geri')}</Button>
      </div>
    </Screen>
  )
}
