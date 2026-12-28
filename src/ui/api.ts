import { hata, type ErrorKey } from '@/i18n/messages/hata'
import { useText } from './locale-provider'

/** Ekran hatayı metin olarak değil anahtar olarak tutar, dil değişince yazı da değişir. */
export type Failure = { readonly key: ErrorKey; readonly seconds?: number }

/** Kendi API'mize JSON gönderir. Başarıda null, aksi halde gösterilecek hatayı döndürür, hiç atmaz. */
export async function send(method: 'POST' | 'PUT' | 'DELETE', path: `/api/${string}`, body?: Record<string, string>): Promise<Failure | null> {
  try {
    const response = await fetch(path, {
      method,
      ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
    if (response.ok) return null
    const { hata: key, saniye } = await response.json() as { hata?: unknown; saniye?: unknown }
    return typeof key === 'string' && key in hata.tr
      ? { key: key as ErrorKey, ...(typeof saniye === 'number' && { seconds: saniye }) }
      : { key: 'beklenmeyen' }
  } catch {
    return { key: 'baglanti' }
  }
}

export function useFailureText() {
  const t = useText(hata)
  return ({ key, seconds = 60 }: Failure) => (key === 'cokIstek' ? t(key, { sayi: Math.ceil(seconds / 60) }) : t(key))
}
