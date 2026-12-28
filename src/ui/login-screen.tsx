'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { giris } from '@/i18n/messages/giris'
import { loginPolicy } from '@/login-policy'
import type { Failure } from './api'
import { Button } from './button'
import { Field } from './field'
import { useText } from './locale-provider'
import { codeSent, justSent, setLoginProgress, useLoginProgress, type LoginProgress } from './login-progress'
import styles from './login-screen.module.css'
import { Screen } from './screen'

type Props = {
  requestCode: (email: string) => Promise<Failure | null>
  signIn: (email: string, code: string) => Promise<Failure | null>
  onSignedIn: () => void
  /** Oturum, kullanıcı ekrandayken kapandı. */
  lost?: boolean
}

/**
 * Girişin iki adımı. Kod istenmişse adres ve süre sekmede saklanır, sayfa yeniden açılsa da kod adımı kalır.
 * Formlar `post` kullanır. Betik yüklenmeden gönderilirse tarayıcı adresi ve kodu URL'ye yazmaz.
 */
export function LoginScreen({ requestCode, signIn, onSignedIn, lost = false }: Props) {
  const progress = useLoginProgress()
  const [previous, setPrevious] = useState<LoginProgress | null>(null)
  return progress
    ? <CodeStep key={progress.email} progress={progress} requestCode={requestCode} signIn={signIn} onSignedIn={onSignedIn} onChangeEmail={() => { setPrevious(progress); setLoginProgress(null) }} />
    : <EmailStep previous={previous} requestCode={requestCode} lost={lost} />
}

function EmailStep({ previous, requestCode, lost }: { previous: LoginProgress | null } & Pick<Props, 'requestCode' | 'lost'>) {
  const t = useText(giris)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const { value, validity } = input.current!
    const email = value.trim()
    if (!validity.valid) return fail({ key: validity.valueMissing ? 'epostaBos' : 'epostaGecersiz' })
    // Adresi düzeltmekten vazgeçen oyuncunun elindeki kod hâlâ geçerlidir, yenisi istenmez.
    if (previous?.email === email && justSent(previous)) return setLoginProgress(previous)
    setPending(true)
    const failed = await requestCode(email)
    setPending(false)
    if (failed) fail(failed)
    else codeSent(email)
  }

  function fail(next: Failure) {
    setFailure(next)
    input.current!.focus()
  }

  return (
    <Screen title={t('baslik')} text={t(lost ? 'oturumBitti' : 'aciklama')}>
      <form method="post" className={styles.form} onSubmit={submit} noValidate>
        <Field
          ref={input}
          label={t('eposta')}
          failure={failure}
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          enterKeyHint="send"
          defaultValue={previous?.email}
          required
          onChange={() => setFailure(null)}
        />
        <Button tone="ana" type="submit" disabled={pending}>{t('kodGonder')}</Button>
      </form>
    </Screen>
  )
}

function CodeStep({ progress, requestCode, signIn, onSignedIn, onChangeEmail }: Props & { progress: LoginProgress; onChangeEmail: () => void }) {
  const t = useText(giris)
  const [code, setCode] = useState('')
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)
  const [resent, setResent] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const elapsed = useSeconds() - Math.floor(progress.sentAt / 1000)
  const codeLeft = loginPolicy.codeSeconds - elapsed
  const resendLeft = loginPolicy.resendSeconds - elapsed
  useEffect(() => input.current!.focus(), [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    if (code.length !== loginPolicy.codeLength) return fail({ key: 'kodEksik' })
    setPending(true)
    const failed = await signIn(progress.email, code)
    if (failed) {
      setPending(false)
      return fail(failed)
    }
    // Düğme, yeni ekran gelene kadar kapalı kalır.
    onSignedIn()
  }

  async function resend() {
    if (pending) return
    setPending(true)
    const failed = await requestCode(progress.email)
    setPending(false)
    if (failed) return fail(failed)
    setCode('')
    setFailure(null)
    setResent(true)
    codeSent(progress.email)
    input.current!.focus()
  }

  function fail(next: Failure) {
    setFailure(next)
    input.current!.focus()
  }

  return (
    <Screen title={t('kodBaslik')} text={<span className={styles.address}>{t('kodAciklama', { adres: progress.email })}</span>}>
      <form method="post" className={styles.form} onSubmit={submit} noValidate>
        <Field
          ref={input}
          label={t('kod')}
          failure={failure ?? (codeLeft <= 0 ? { key: 'kodSuresi' } : null)}
          hint={<span role="timer">{t('kalan', { sure: clock(codeLeft) })}</span>}
          type="text"
          name="kod"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint="done"
          value={code}
          onChange={event => {
            // Yapıştırılan metindeki boşluk ve tire atılır. maxLength kullanılmaz, çünkü yapıştırmayı baştan keser.
            setCode(event.target.value.replace(/\D/g, '').slice(0, loginPolicy.codeLength))
            setFailure(null)
          }}
        />
        <Button tone="ana" type="submit" disabled={pending}>{t('girisYap')}</Button>
      </form>
      <div className={styles.more}>
        <Button tone="ikincil" disabled={pending || resendLeft > 0} onClick={resend}>
          {resendLeft > 0 ? t('yeniKodSure', { sure: clock(resendLeft) }) : t('yeniKod')}
        </Button>
        <Button tone="ikincil" disabled={pending} onClick={onChangeEmail}>{t('adresDuzelt')}</Button>
      </div>
      <p role="status" className={styles.status}>{resent && elapsed < 10 && t('yeniKodGitti')}</p>
    </Screen>
  )
}

const everySecond = (notify: () => void) => {
  const timer = setInterval(notify, 250)
  return () => clearInterval(timer)
}
const useSeconds = () => useSyncExternalStore(everySecond, () => Math.floor(Date.now() / 1000), () => 0)

const clock = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, '0')}`
