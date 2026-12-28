import { useSyncExternalStore } from 'react'
import { loginPolicy } from '@/login-policy'

/** Kodu beklenen adres ve gönderildiği an. */
export type LoginProgress = { readonly email: string; readonly sentAt: number }

// Oyuncu kodu okumak için posta uygulamasına geçince telefon sekmeyi kapatabilir. Kayıt yalnız bu sekmede yaşar.
const KEY = 'sedef-giris'
const listeners = new Set<() => void>()
let cached: { raw: string | null; value: LoginProgress | null } = { raw: null, value: null }

function parse(raw: string | null): LoginProgress | null {
  try {
    const value = JSON.parse(raw ?? 'null') as Partial<LoginProgress> | null
    if (typeof value?.email !== 'string' || typeof value.sentAt !== 'number') return null
    return Date.now() - value.sentAt < 2 * loginPolicy.codeSeconds * 1000 ? { email: value.email, sentAt: value.sentAt } : null
  } catch {
    return null
  }
}

function read(): LoginProgress | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(KEY)
  } catch {
    return cached.value
  }
  if (raw !== cached.raw) cached = { raw, value: parse(raw) }
  return cached.value
}

export function setLoginProgress(value: LoginProgress | null): void {
  const raw = value && JSON.stringify(value)
  cached = { raw, value }
  try {
    if (raw) sessionStorage.setItem(KEY, raw)
    else sessionStorage.removeItem(KEY)
  } catch {
    // Depo kapalıysa kayıt yalnız açık sayfada kalır.
  }
  listeners.forEach(notify => notify())
}

export const codeSent = (email: string): void => setLoginProgress({ email, sentAt: Date.now() })

/** Az önce gönderilen kod için sunucu zaten yenisini vermez, eldeki kod sorulmaya devam edilir. */
export const justSent = ({ sentAt }: LoginProgress): boolean => Date.now() - sentAt < loginPolicy.resendSeconds * 1000

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

export const useLoginProgress = () => useSyncExternalStore(subscribe, read, () => null)
