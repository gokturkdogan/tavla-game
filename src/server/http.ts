import 'server-only'
import type { ErrorKey } from '@/i18n/messages/hata'
import { databaseErrorOf } from './db/errors'
import { EnvError } from './env'

const MAX_BODY = 2048

/** İstemciye giden tek hata biçimi. Ayrıntı değil, yerelleştirilmiş metnin anahtarını taşır. */
export class RequestError extends Error {
  override name = 'RequestError'
  readonly status: number
  readonly key: ErrorKey
  readonly seconds: number | undefined
  constructor(status: number, key: ErrorKey, seconds?: number) {
    super(key)
    this.status = status
    this.key = key
    this.seconds = seconds
  }
}

export function reply(body: object, status = 200, headers = new Headers()): Response {
  headers.set('cache-control', 'no-store')
  return Response.json(body, { status, headers })
}

/** Rotaların ortak dış katmanı. Beklenmeyen hatanın mesajı ne istemciye ne loga yazılır. */
export async function serve(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work()
  } catch (error) {
    if (error instanceof RequestError) {
      const { status, key, seconds } = error
      return reply({ hata: key, saniye: seconds }, status, new Headers(seconds ? { 'retry-after': String(seconds) } : undefined))
    }
    if (error instanceof EnvError) {
      console.error('Eksik ayar ·', error.message)
      return reply({ hata: 'girisKapali' }, 503)
    }
    console.error('İstek işlenemedi ·', databaseErrorOf(error)?.code ?? (error instanceof Error ? error.name : 'bilinmiyor'))
    return reply({ hata: 'beklenmeyen' }, 500)
  }
}

/**
 * Durum değiştiren her istek uygulamanın kendi kökünden gelmelidir. Tarayıcı POST, PUT ve DELETE ile Origin gönderir,
 * bu yüzden eksik Origin de reddedilir. Geliştirmede telefondan açılan yerel ağ adresi Host ile eşleşirse yeterlidir.
 */
export function requireSameOrigin(request: Request, baseUrl: string): void {
  const origin = request.headers.get('origin')
  const local = process.env.NODE_ENV === 'development' && origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host')
  if (origin !== baseUrl && !local) throw new RequestError(403, 'beklenmeyen')
}

/** Küçük bir JSON nesnesi okur. Alanları çağıran denetler. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const invalid = new RequestError(400, 'beklenmeyen')
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new RequestError(415, 'beklenmeyen')
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) throw new RequestError(413, 'beklenmeyen')
  const text = await request.text()
  if (text.length > MAX_BODY) throw new RequestError(413, 'beklenmeyen')
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw invalid
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw invalid
  return body as Record<string, unknown>
}

/** Tam olarak istenen metin alanlarını taşıyan gövdeyi okur. Fazla veya eksik alan reddedilir. */
export async function readFields<const Name extends string>(request: Request, names: readonly Name[]): Promise<Record<Name, string>> {
  const body = await readJson(request)
  const entries = Object.entries(body)
  const complete = entries.length === names.length && entries.every(([name, value]) => names.some(expected => expected === name) && typeof value === 'string')
  if (!complete) throw new RequestError(400, 'beklenmeyen')
  return body as Record<Name, string>
}

/** Vercel iki başlığı da kendisi yazar, istemcinin gönderdiği değeri geçirmez. IPv6 için ağın ilk 64 biti kullanılır. */
export function clientIp(headers: Headers): string {
  const ip = headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'bilinmiyor'
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head = '', tail] = ip.split('::')
  const groups = head.split(':').filter(Boolean)
  const missing = tail === undefined ? 0 : 8 - groups.length - tail.split(':').filter(Boolean).length
  return [...groups, ...Array<string>(missing).fill('0')].slice(0, 4).join(':')
}
