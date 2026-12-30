import 'server-only'
import { createCipheriv, createECDH, createPrivateKey, ECDH, hkdfSync, randomBytes, sign, type KeyObject } from 'node:crypto'

/** Tarayıcının verdiği adres ve iletiyi yalnız o cihazın açabilmesini sağlayan anahtarlar. İkisi de base64url yazılır. */
export type PushTarget = { readonly endpoint: string; readonly p256dh: string; readonly auth: string }

export type PushSender = {
  /** Tarayıcı aboneliği bu anahtara bağlar, gizli değildir. */
  readonly publicKey: string
  /** Abonelik bitmişse false döner. Ulaşmayan her gönderim hata atar. */
  readonly send: (target: PushTarget, text: string) => Promise<boolean>
}

const CURVE = 'prime256v1'
const TIMEOUT_MS = 8_000
/** Telefon kapalıysa ileti bu kadar bekletilir. */
const TTL_SECONDS = 3 * 24 * 60 * 60
/** Servisler bir günden uzun imzayı reddeder. */
const TOKEN_SECONDS = 12 * 60 * 60
const RECORD_SIZE = 4096
const MAX_ENDPOINT = 1024
/** Chrome ve türevleri, Firefox, Safari, Edge. Sunucu istemcinin verdiği adrese istek attığı için liste kapalıdır. */
const hosts = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/

const bytes = (value: string): Buffer => Buffer.from(value, 'base64url')

/** Bilinen bir bildirim servisini ve geçerli anahtarları göstermiyorsa null. */
export function readTarget({ endpoint, p256dh, auth }: PushTarget): PushTarget | null {
  const url = endpoint.length <= MAX_ENDPOINT && URL.canParse(endpoint) ? new URL(endpoint) : null
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password || !hosts.test(url.hostname)) return null
  if (![p256dh, auth].every(value => /^[\w-]+$/.test(value)) || bytes(p256dh).length !== 65 || bytes(auth).length !== 16) return null
  try {
    // Eğri üstünde olmayan nokta burada hata verir.
    ECDH.convertKey(bytes(p256dh), CURVE)
  } catch {
    return null
  }
  return { endpoint: url.href, p256dh, auth }
}

/** RFC 8291. İleti yalnız cihazda açılır, bildirim servisi içeriği göremez. `seed` yalnız testte verilir. */
export function encrypt(text: string, { p256dh, auth }: Pick<PushTarget, 'p256dh' | 'auth'>, seed?: { readonly salt: Buffer; readonly privateKey: Buffer }): Buffer {
  const own = createECDH(CURVE)
  if (seed) own.setPrivateKey(seed.privateKey)
  else own.generateKeys()
  const salt = seed?.salt ?? randomBytes(16)
  const derive = (secret: Buffer, extra: Buffer, info: string | Buffer, size: number) => Buffer.from(hkdfSync('sha256', secret, extra, info, size))
  const secret = derive(own.computeSecret(bytes(p256dh)), bytes(auth), Buffer.concat([Buffer.from('WebPush: info\0'), bytes(p256dh), own.getPublicKey()]), 32)
  const cipher = createCipheriv('aes-128-gcm', derive(secret, salt, 'Content-Encoding: aes128gcm\0', 16), derive(secret, salt, 'Content-Encoding: nonce\0', 12))
  const sizes = Buffer.alloc(5)
  sizes.writeUInt32BE(RECORD_SIZE)
  sizes.writeUInt8(own.getPublicKey().length, 4)
  // Sondaki 2, tek ve son parçanın işaretidir.
  return Buffer.concat([salt, sizes, own.getPublicKey(), cipher.update(text, 'utf8'), cipher.update(Buffer.of(2)), cipher.final(), cipher.getAuthTag()])
}

/** RFC 8292. İmza göndereni tanıtır, başkası bu aboneliklere ileti yollayamaz. */
function authorize(endpoint: string, key: KeyObject, publicKey: string, subject: string, now: number): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const body = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + TOKEN_SECONDS, sub: subject })}`
  return `vapid t=${body}.${sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${publicKey}`
}

/**
 * Telefon bildirimi göndericisi. `VAPID_PRIVATE_KEY` tek ayardır, açık anahtar ondan hesaplanır.
 * Anahtarı biçimsizse null döner. İsteğe bağlı bir ayar yüzünden giriş ve oyun kapanmaz.
 */
export function createPush(privateKey: string | undefined, subject: string, now: () => number = Date.now): PushSender | null {
  const value = privateKey?.trim()
  if (!value) return null
  const pair = createECDH(CURVE)
  try {
    if (!/^[\w-]{43}$/.test(value)) throw new Error('uzunluk')
    pair.setPrivateKey(bytes(value))
  } catch {
    console.error('VAPID_PRIVATE_KEY biçimi hatalı, telefon bildirimi kapalı')
    return null
  }
  const point = pair.getPublicKey()
  const publicKey = point.toString('base64url')
  const key = createPrivateKey({
    format: 'jwk',
    key: { kty: 'EC', crv: 'P-256', d: value, x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') },
  })
  return {
    publicKey,
    async send(target, text) {
      const response = await fetch(target.endpoint, {
        method: 'POST',
        headers: {
          authorization: authorize(target.endpoint, key, publicKey, subject, now()),
          'content-type': 'application/octet-stream',
          'content-encoding': 'aes128gcm',
          ttl: String(TTL_SECONDS),
          // Android ekranı uzun süredir kapalı telefonda daha düşük önceliği saatlerce bekletebilir.
          urgency: 'high',
        },
        body: new Uint8Array(encrypt(text, target)),
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      await response.body?.cancel()
      if (response.status === 404 || response.status === 410) return false
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return true
    },
  }
}
