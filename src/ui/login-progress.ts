import { useMemo } from 'react'
import { loginPolicy } from '@/login-policy'
import { createTabStore } from './tab-store'

/** Kod yeni hesap için mi, yeni şifre için mi istendi. Sunucuda ikisi aynı yoldur, yalnız ekranın sözleri değişir. */
export type Purpose = 'kayit' | 'yenile'

/** Kodu beklenen adres ve gönderildiği an. Şifre burada hiçbir zaman saklanmaz, kodla birlikte yazılır. */
export type LoginProgress = { readonly email: string; readonly sentAt: number; readonly purpose: Purpose }

// Oyuncu kodu okumak için posta uygulamasına geçince telefon sekmeyi kapatabilir. Kayıt yalnız bu sekmede yaşar.
const store = createTabStore('sedef-giris')

function parse(raw: string | null): LoginProgress | null {
  try {
    const value = JSON.parse(raw ?? 'null') as Partial<LoginProgress> | null
    if (typeof value?.email !== 'string' || typeof value.sentAt !== 'number') return null
    const purpose = value.purpose === 'yenile' ? 'yenile' : 'kayit'
    return Date.now() - value.sentAt < 2 * loginPolicy.codeSeconds * 1000 ? { email: value.email, sentAt: value.sentAt, purpose } : null
  } catch {
    return null
  }
}

export const setLoginProgress = (value: LoginProgress | null): void => store.write(value && JSON.stringify(value))

export const codeSent = (email: string, purpose: Purpose): void => setLoginProgress({ email, sentAt: Date.now(), purpose })

/** Az önce gönderilen kod için sunucu zaten yenisini vermez, eldeki kod sorulmaya devam edilir. */
export const justSent = ({ sentAt }: LoginProgress): boolean => Date.now() - sentAt < loginPolicy.resendSeconds * 1000

export function useLoginProgress(): LoginProgress | null {
  const raw = store.useValue()
  return useMemo(() => parse(raw), [raw])
}
