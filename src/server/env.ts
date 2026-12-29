import 'server-only'
import type { ClientConfig } from 'pg'

/**
 * `DATABASE_URL` havuzlu çalışma bağlantısıdır, Vercel Preview onun yerine `PREVIEW_DATABASE_URL` okur. `DATABASE_URL_DIRECT` yalnız migration ve yönetim,
 * `TEST_DATABASE_URL` yalnız bağımsız test içindir. Son ikisini uygulama kodu okumaz, `scripts/db` okur.
 */
export type ConnectionName = 'DATABASE_URL' | 'PREVIEW_DATABASE_URL' | 'DATABASE_URL_DIRECT' | 'TEST_DATABASE_URL'

export type Connection = Required<Pick<ClientConfig, 'host' | 'port' | 'user' | 'password' | 'database'>> &
  Pick<ClientConfig, 'ssl' | 'enableChannelBinding'>

/** Mesajında yalnız anahtar adı ve neden bulunur. Adres, kullanıcı ve parola asla yazılmaz. */
export class EnvError extends Error {
  override name = 'EnvError'
  constructor(key: string, reason: string) {
    super(`${key} · ${reason}`)
  }
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])
const NEON = /\.neon\.tech$/
const POOLER = /^[^.]+-pooler\./
const SAFE_SSL_MODES = new Set([null, 'require', 'verify-ca', 'verify-full'])

export function readConnection(name: ConnectionName, env: Readonly<Record<string, string | undefined>> = process.env): Connection {
  const value = env[name]?.trim()
  if (!value) throw new EnvError(name, 'tanımlı değil')

  // URL hatası girdiyi taşıdığı için yakalanır ve neden olarak eklenmez.
  const url = URL.canParse(value) ? new URL(value) : null
  if (!url || !/^postgres(ql)?:$/.test(url.protocol)) throw new EnvError(name, 'geçerli bir postgresql:// adresi değil')
  const [user, password, database] = [url.username, url.password, url.pathname.slice(1)].map(decode)
  if (!url.hostname || !user || !password || !database) throw new EnvError(name, 'sunucu, kullanıcı, parola veya veritabanı eksik')

  const target = { host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port || 5432), user, password, database }
  if (LOOPBACK.has(url.hostname)) return { ...target, ssl: false, enableChannelBinding: false }

  if (!SAFE_SSL_MODES.has(url.searchParams.get('sslmode'))) throw new EnvError(name, 'sslmode TLS doğrulamasını kapatamaz')
  if (NEON.test(url.hostname)) {
    const pooled = POOLER.test(url.hostname)
    const runtime = name === 'DATABASE_URL' || name === 'PREVIEW_DATABASE_URL'
    if (runtime && !pooled) throw new EnvError(name, 'havuzlu (-pooler) adres olmalı')
    if (!runtime && pooled) throw new EnvError(name, 'doğrudan adres olmalı, -pooler içeremez')
  }
  return {
    ...target,
    // sslmode ne derse desin sertifika ve sunucu adı doğrulanır.
    ssl: { rejectUnauthorized: true },
    // Sunucu destekliyorsa SCRAM-SHA-256-PLUS seçilir. Desteği gizleyen bir aracıyı SCRAM'in kendisi yakalar.
    enableChannelBinding: url.searchParams.get('channel_binding') !== 'disable',
  }
}

/**
 * Uygulamanın çalışma bağlantısı. Preview canlı veritabanını hiçbir koşulda açmaz: `DATABASE_URL` yanlışlıkla
 * bütün ortamlara girilmişse yok sayılır, iki anahtar aynı yeri gösteriyorsa bağlantı kurulmaz.
 */
export function readRuntimeConnection(env: Readonly<Record<string, string | undefined>> = process.env): Connection {
  if (env.VERCEL_ENV !== 'preview') return readConnection('DATABASE_URL', env)
  const preview = readConnection('PREVIEW_DATABASE_URL', env)
  if (env.DATABASE_URL?.trim() && sameTarget(preview, readConnection('DATABASE_URL', env))) throw new EnvError('PREVIEW_DATABASE_URL', 'canlı veritabanını gösteriyor')
  return preview
}

/** İki bağlantı aynı veritabanına mı gidiyor? Neon'da havuzlu ve doğrudan adres yalnız `-pooler` ile ayrılır. */
export function sameTarget(a: Connection, b: Connection): boolean {
  const key = ({ host, port, database }: Connection) => [host.replace(/^([^.]+)-pooler\./, '$1.').toLowerCase(), port, database].join('|')
  return key(a) === key(b)
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return ''
  }
}

export type AccountEnv = {
  readonly secret: string
  /** Uygulamanın tek güvenilir kökü, örneğin `https://ornek.com`. */
  readonly baseUrl: string
  /** Yoksa gerçek e-posta gönderilemez. */
  readonly gmail: { readonly user: string; readonly appPassword: string } | null
}

export function readAccountEnv(env: Readonly<Record<string, string | undefined>> = process.env): AccountEnv {
  const read = (name: string) => env[name]?.trim() || null
  const secret = read('BETTER_AUTH_SECRET')
  if (!secret) throw new EnvError('BETTER_AUTH_SECRET', 'tanımlı değil')
  if (secret.length < 32) throw new EnvError('BETTER_AUTH_SECRET', 'en az 32 karakter olmalı')

  const address = read('BETTER_AUTH_URL') ?? (env.NODE_ENV === 'development' ? 'http://localhost:3000' : null)
  if (!address) throw new EnvError('BETTER_AUTH_URL', 'tanımlı değil')
  const url = URL.canParse(address) ? new URL(address) : null
  if (!url || !/^https?:$/.test(url.protocol) || url.href !== url.origin + '/') throw new EnvError('BETTER_AUTH_URL', 'yalnız kök adres olmalı, örneğin https://ornek.com')
  if (url.protocol === 'http:' && !LOOPBACK.has(url.hostname)) throw new EnvError('BETTER_AUTH_URL', 'https olmalı')

  // Google şifreyi dörtlü gruplar hâlinde gösterir, boşluklarıyla yapıştırılabilir.
  const [user, appPassword] = [read('GMAIL_USER'), read('GMAIL_APP_PASSWORD')?.replace(/\s/g, '')]
  if (!user && !appPassword) return { secret, baseUrl: url.origin, gmail: null }
  if (!user || !/^[^\s@<>]+@[^\s@<>]+$/.test(user)) throw new EnvError('GMAIL_USER', 'gönderen hesabın tam adresi olmalı')
  if (!appPassword || !/^[a-z]{16}$/i.test(appPassword)) throw new EnvError('GMAIL_APP_PASSWORD', '16 harfli uygulama şifresi olmalı, hesap parolası kullanılamaz')
  return { secret, baseUrl: url.origin, gmail: { user, appPassword } }
}
