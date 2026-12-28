import 'server-only'
import type { ClientConfig } from 'pg'

/**
 * `DATABASE_URL` havuzlu çalışma bağlantısıdır. `DATABASE_URL_DIRECT` yalnız migration ve yönetim,
 * `TEST_DATABASE_URL` yalnız bağımsız test içindir. Son ikisini uygulama kodu okumaz, `scripts/db` okur.
 */
export type ConnectionName = 'DATABASE_URL' | 'DATABASE_URL_DIRECT' | 'TEST_DATABASE_URL'

export type Connection = Required<Pick<ClientConfig, 'host' | 'port' | 'user' | 'password' | 'database'>> &
  Pick<ClientConfig, 'ssl' | 'enableChannelBinding'>

/** Mesajında yalnız anahtar adı ve neden bulunur. Adres, kullanıcı ve parola asla yazılmaz. */
export class EnvError extends Error {
  override name = 'EnvError'
  constructor(key: ConnectionName, reason: string) {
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
    if (name === 'DATABASE_URL' && !pooled) throw new EnvError(name, 'havuzlu (-pooler) adres olmalı')
    if (name !== 'DATABASE_URL' && pooled) throw new EnvError(name, 'doğrudan adres olmalı, -pooler içeremez')
  }
  return {
    ...target,
    // sslmode ne derse desin sertifika ve sunucu adı doğrulanır.
    ssl: { rejectUnauthorized: true },
    // Sunucu destekliyorsa SCRAM-SHA-256-PLUS seçilir. Desteği gizleyen bir aracıyı SCRAM'in kendisi yakalar.
    enableChannelBinding: url.searchParams.get('channel_binding') !== 'disable',
  }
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
