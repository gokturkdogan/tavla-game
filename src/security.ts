/** Ably'nin istemci paketindeki adresler: ana sunucu, yedekleri ve bağlantı denetimi. Paket yükselince test farkı yakalar. */
const ablyHosts = [
  'main.realtime.ably.net',
  ...['a', 'b', 'c', 'd', 'e'].map(id => `main.${id}.fallback.ably-realtime.com`),
]
export const liveSources = [
  ...ablyHosts.flatMap(host => [`https://${host}`, `wss://${host}`]),
  'https://internet-up.ably-realtime.com',
  'wss://ws-up.ably-realtime.com',
]

type Options = {
  /** İzin verilen satır içi betik ve biçim: istek başına `nonce-…` ya da sabit sayfa için `sha256-…`. */
  readonly scripts: readonly string[]
  readonly styles?: readonly string[]
  readonly fonts?: readonly string[]
  /** Bildirim sağlayıcısı açıksa onun adresleri de eklenir. */
  readonly live?: boolean
  /** `next dev` betiği `eval` ile, biçimi satır içi, yenilemeyi WebSocket ile yapar. */
  readonly development?: boolean
}

/** Sayfanın içerik güvenlik kuralı. Yazılmayan her kaynak türü kapalıdır. */
export function contentPolicy({ scripts, styles = [], fonts = [], live = false, development = false }: Options): string {
  const rules: Record<string, readonly string[]> = {
    'default-src': ["'none'"],
    'script-src': ["'self'", ...scripts.map(source => `'${source}'`), ...(development ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", ...(development ? ["'unsafe-inline'"] : styles.map(source => `'${source}'`))],
    'img-src': ["'self'"],
    'font-src': ["'self'", ...fonts],
    'connect-src': ["'self'", ...(live ? liveSources : []), ...(development ? ['ws:'] : [])],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'"],
    'form-action': ["'self'"],
    'base-uri': ["'none'"],
    'frame-ancestors': ["'none'"],
  }
  return Object.entries(rules).map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ')
}

/** Her yanıta eklenen başlıklar. HTTPS zorunluluğunu Vercel kendisi yazar. */
export const responseHeaders = [
  { key: 'x-content-type-options', value: 'nosniff' },
  // Adres başka siteye gitmez. `no-referrer` olamaz, tarayıcı o zaman Origin yerine null yollar ve kendi isteklerimiz reddedilir.
  { key: 'referrer-policy', value: 'same-origin' },
  { key: 'cross-origin-opener-policy', value: 'same-origin' },
  { key: 'permissions-policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
]
