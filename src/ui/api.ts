import { hata, type ErrorKey } from '@/i18n/messages/hata'
import { useText } from './locale-provider'

/** Ekran hatayı metin olarak değil anahtar olarak tutar, dil değişince yazı da değişir. */
export type Failure = { readonly key: ErrorKey; readonly seconds?: number }
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

/** Yanıtı gelmeyen istek bu kadar sonra bağlantı hatası sayılır. Giriş kodu e-postayı beklediği için uzundur. */
const TIMEOUT_MS = 20_000

/** Kendi API'mizi çağırır, hiç atmaz. Ret yanıtı da veri taşıyabilir (güncel maç gibi), bu yüzden alanlar isteğe bağlıdır. */
export async function call<T extends object>(method: Method, path: `/api/${string}`, body?: object, timeoutMs = TIMEOUT_MS): Promise<{ data: Partial<T>; failure: Failure | null }> {
  try {
    const response = await fetch(path, {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
      ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
    const data = await response.json() as Partial<T> & { hata?: unknown; saniye?: unknown }
    if (response.ok) return { data, failure: null }
    const { hata: key, saniye } = data
    const known = typeof key === 'string' && key in hata.tr
    return { data, failure: known ? { key: key as ErrorKey, ...(typeof saniye === 'number' && { seconds: saniye }) } : { key: 'beklenmeyen' } }
  } catch {
    return { data: {}, failure: { key: 'baglanti' } }
  }
}

/** Yalnız sonucu önemli olan istek. Başarıda null döner. */
export const send = async (method: Method, path: `/api/${string}`, body?: Record<string, string>): Promise<Failure | null> =>
  (await call(method, path, body)).failure

/** Sunucudan karar gelmedi. İsteğin uygulanıp uygulanmadığı bilinmez. */
export const unanswered = (failure: Failure | null): boolean => failure?.key === 'baglanti' || failure?.key === 'beklenmeyen'

/** Oturum bitmiş veya profil silinmiş. Sayfa sunucudan yenilenince giriş ekranı gelir. */
export const signedOut = (failure: Failure | null): boolean => failure?.key === 'oturumYok' || failure?.key === 'profilEksik'

/** Komut kimliği. `randomUUID` yalnız güvenli adreste vardır, telefondan yerel ağla denerken yoktur. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = bytes[6]! & 0x0f | 0x40
  bytes[8] = bytes[8]! & 0x3f | 0x80
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}

export function useFailureText() {
  const t = useText(hata)
  return ({ key, seconds = 60 }: Failure) => (key === 'cokIstek' ? t(key, { sayi: Math.ceil(seconds / 60) }) : t(key))
}
