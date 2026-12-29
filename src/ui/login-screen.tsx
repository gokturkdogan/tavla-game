'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type RefObject } from 'react'
import { giris } from '@/i18n/messages/giris'
import { loginPolicy, passwordError } from '@/login-policy'
import type { Failure } from './api'
import { Button } from './button'
import { Field } from './field'
import { useText } from './locale-provider'
import { codeSent, justSent, setLoginProgress, useLoginProgress, type LoginProgress, type Purpose } from './login-progress'
import styles from './login-screen.module.css'
import { PasswordField } from './password-field'
import { Screen } from './screen'

type Props = {
  signIn: (email: string, password: string) => Promise<Failure | null>
  requestCode: (email: string) => Promise<Failure | null>
  /** Kodu doğrular, şifreyi yazar ve oturumu açar. */
  register: (email: string, code: string, password: string) => Promise<Failure | null>
  onSignedIn: () => void
  /** Oturum, kullanıcı ekrandayken kapandı. */
  lost?: boolean
}

/**
 * Giriş e-posta ve şifreyledir. E-posta kodu yalnız hesap açarken ve şifre yenilerken istenir.
 * Kod istenmişse adres ve süre sekmede saklanır, sayfa yeniden açılsa da kod adımı kalır.
 * Formlar `post` kullanır. Betik yüklenmeden gönderilirse tarayıcı adresi ve şifreyi URL'ye yazmaz.
 */
export function LoginScreen(props: Props) {
  const progress = useLoginProgress()
  const [purpose, setPurpose] = useState<Purpose | null>(null)
  const [previous, setPrevious] = useState<LoginProgress | null>(null)
  /** Adımlar arasında geçince yazılan adres kaybolmaz. */
  const [email, setEmail] = useState('')
  if (progress) {
    const change = () => {
      setPrevious(progress)
      setEmail(progress.email)
      setPurpose(progress.purpose)
      setLoginProgress(null)
    }
    return <CodeStep key={progress.email} {...props} progress={progress} onChangeEmail={change} />
  }
  if (purpose) return <EmailStep key={purpose} {...props} purpose={purpose} previous={previous} email={email} onEmail={setEmail} onBack={() => setPurpose(null)} />
  return <PasswordStep {...props} email={email} onEmail={setEmail} onPurpose={setPurpose} />
}

type Typed = { email: string; onEmail: (email: string) => void }

/** Adres alanının ortak denetimi. Kural tarayıcınındır, sunucu ayrıca denetler. */
function emailProblem({ value, validity }: HTMLInputElement): Failure | null {
  if (value.trim() && validity.valid) return null
  return { key: validity.valueMissing || !value.trim() ? 'epostaBos' : 'epostaGecersiz' }
}

function EmailField({ email, onEmail, input, failure, last }: Typed & { input: RefObject<HTMLInputElement | null>; failure: Failure | null; last: boolean }) {
  const t = useText(giris)
  return (
    <Field
      ref={input}
      label={t('eposta')}
      failure={failure}
      type="email"
      name="email"
      autoComplete={last ? 'email' : 'username'}
      autoCapitalize="none"
      enterKeyHint={last ? 'send' : 'next'}
      defaultValue={email}
      required
      onChange={event => onEmail(event.target.value)}
    />
  )
}

type Wrong = { readonly field: 'email' | 'password' | 'code'; readonly failure: Failure }

function PasswordStep({ signIn, onSignedIn, lost = false, email, onEmail, onPurpose }: Props & Typed & { onPurpose: (purpose: Purpose) => void }) {
  const t = useText(giris)
  const [wrong, setWrong] = useState<Wrong | null>(null)
  const [pending, setPending] = useState(false)
  const address = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const problem = emailProblem(address.current!)
    if (problem) return fail('email', problem)
    if (!password.current!.value) return fail('password', { key: 'sifreBos' })
    setPending(true)
    const failed = await signIn(address.current!.value.trim(), password.current!.value)
    // Düğme, yeni ekran gelene kadar kapalı kalır.
    if (!failed) return onSignedIn()
    setPending(false)
    fail(failed.key === 'epostaGecersiz' ? 'email' : 'password', failed)
  }

  function fail(field: Wrong['field'], failure: Failure) {
    setWrong({ field, failure })
    const input = field === 'email' ? address : password
    input.current!.focus()
  }

  const failureOf = (field: Wrong['field']) => (wrong?.field === field ? wrong.failure : null)
  return (
    <Screen title={t('baslik')} text={lost && t('oturumBitti')}>
      <form method="post" className={styles.form} onSubmit={submit} noValidate>
        <EmailField email={email} onEmail={value => { onEmail(value); setWrong(null) }} input={address} failure={failureOf('email')} last={false} />
        <PasswordField ref={password} label={t('sifre')} failure={failureOf('password')} autoComplete="current-password" enterKeyHint="go" onChange={() => setWrong(null)} />
        <Button tone="ana" type="submit" disabled={pending}>{t('girisYap')}</Button>
      </form>
      <div className={styles.more}>
        <Button tone="ikincil" disabled={pending} onClick={() => onPurpose('kayit')}>{t('kayitOl')}</Button>
        <Button tone="ikincil" disabled={pending} onClick={() => onPurpose('yenile')}>{t('unuttum')}</Button>
      </div>
    </Screen>
  )
}

function EmailStep({ purpose, previous, requestCode, email, onEmail, onBack }: Props & Typed & { purpose: Purpose; previous: LoginProgress | null; onBack: () => void }) {
  const t = useText(giris)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current!.focus(), [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const address = input.current!.value.trim()
    const problem = emailProblem(input.current!)
    if (problem) return fail(problem)
    // Adresi düzeltmekten vazgeçen oyuncunun elindeki kod hâlâ geçerlidir, yenisi istenmez.
    if (previous?.email === address && justSent(previous)) return setLoginProgress({ ...previous, purpose })
    setPending(true)
    const failed = await requestCode(address)
    setPending(false)
    if (failed) fail(failed)
    else codeSent(address, purpose)
  }

  function fail(next: Failure) {
    setFailure(next)
    input.current!.focus()
  }

  return (
    <Screen title={t(`${purpose}Baslik`)} text={t(`${purpose}Aciklama`)}>
      <form method="post" className={styles.form} onSubmit={submit} noValidate>
        <EmailField email={email} onEmail={value => { onEmail(value); setFailure(null) }} input={input} failure={failure} last />
        <Button tone="ana" type="submit" disabled={pending}>{t('kodGonder')}</Button>
      </form>
      <Button tone="ikincil" disabled={pending} onClick={onBack}>{t('girise')}</Button>
    </Screen>
  )
}

function CodeStep({ progress, requestCode, register, onSignedIn, onChangeEmail }: Props & { progress: LoginProgress; onChangeEmail: () => void }) {
  const t = useText(giris)
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState<Wrong | null>(null)
  const [pending, setPending] = useState(false)
  const [resent, setResent] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const elapsed = useSeconds() - Math.floor(progress.sentAt / 1000)
  const codeLeft = loginPolicy.codeSeconds - elapsed
  const resendLeft = loginPolicy.resendSeconds - elapsed
  useEffect(() => input.current!.focus(), [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    if (code.length !== loginPolicy.codeLength) return fail('code', { key: 'kodEksik' })
    const chosen = password.current!.value
    const problem = passwordError(chosen)
    if (problem) return fail('password', { key: chosen ? problem : 'sifreBos' })
    setPending(true)
    const failed = await register(progress.email, code, chosen)
    if (failed) {
      setPending(false)
      return fail(failed.key.startsWith('sifre') ? 'password' : 'code', failed)
    }
    onSignedIn()
  }

  async function resend() {
    if (pending) return
    setPending(true)
    const failed = await requestCode(progress.email)
    setPending(false)
    if (failed) return fail('code', failed)
    setCode('')
    setWrong(null)
    setResent(true)
    codeSent(progress.email, progress.purpose)
    input.current!.focus()
  }

  function fail(field: Wrong['field'], failure: Failure) {
    setWrong({ field, failure })
    const target = field === 'password' ? password : input
    target.current!.focus()
  }

  return (
    <Screen title={t('kodBaslik')} text={<span className={styles.address}>{t('kodAciklama', { adres: progress.email })}</span>} picture={false}>
      <form method="post" className={`${styles.form} ${styles.pair}`} onSubmit={submit} noValidate>
        {/* Şifre yöneticisi yeni şifreyi bu adresle eşler. */}
        <input type="email" name="email" autoComplete="username" value={progress.email} readOnly hidden />
        <Field
          ref={input}
          label={t('kod')}
          failure={wrong?.field === 'code' ? wrong.failure : codeLeft <= 0 ? { key: 'kodSuresi' } : null}
          hint={<span role="timer">{t('kalan', { sure: clock(codeLeft) })}</span>}
          type="text"
          name="kod"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint="next"
          value={code}
          onChange={event => {
            // Yapıştırılan metindeki boşluk ve tire atılır. maxLength kullanılmaz, çünkü yapıştırmayı baştan keser.
            setCode(event.target.value.replace(/\D/g, '').slice(0, loginPolicy.codeLength))
            setWrong(null)
          }}
        />
        <PasswordField
          ref={password}
          label={t(progress.purpose === 'kayit' ? 'sifre' : 'yeniSifre')}
          failure={wrong?.field === 'password' ? wrong.failure : null}
          hint={t('sifreKural')}
          autoComplete="new-password"
          enterKeyHint="done"
          onChange={() => setWrong(null)}
        />
        <Button tone="ana" type="submit" disabled={pending}>{t(progress.purpose === 'kayit' ? 'kaydiBitir' : 'sifreyiKaydet')}</Button>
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
