import 'server-only'
import { createHmac } from 'node:crypto'
import type { Notice } from '@/live/notice'
import { livePolicy } from '@/live/policy'

/** Bildirim sağlayıcısı. Yoksa oyun sürüm sorgusuyla çalışır. */
export type Provider = {
  /** Tek kanalı yalnız dinlemeye yarayan, kısa ömürlü imzalı izin. */
  readonly grant: (channel: string) => string
  /** Süresi sınırlıdır, ulaşmazsa hata atar. */
  readonly publish: (channel: string, notice: Notice) => Promise<void>
}

const HOST = 'https://main.realtime.ably.net'
const encode = (value: object | string) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')

/**
 * Sunucu tarafı iki iş yapar, bunun için Ably paketi gerekmez: JWT imzalamak ve HTTP ile yayınlamak.
 * Anahtarı biçimsizse null döner. İsteğe bağlı bir ayar yüzünden giriş ve oyun kapanmaz.
 */
export function createAbly(apiKey: string | undefined, now: () => number = Date.now): Provider | null {
  const key = apiKey?.trim()
  if (!key) return null
  const [name, secret, ...rest] = key.split(':')
  if (!name || !/^[\w-]+\.[\w-]+$/.test(name) || !secret || rest.length > 0) {
    console.error('ABLY_API_KEY biçimi hatalı, canlı bildirim kapalı')
    return null
  }
  const authorization = `Basic ${Buffer.from(key).toString('base64')}`
  return {
    grant(channel) {
      const iat = Math.floor(now() / 1000)
      const body = `${encode({ typ: 'JWT', alg: 'HS256', kid: name })}.${encode({
        iat, exp: iat + livePolicy.grantSeconds, 'x-ably-capability': JSON.stringify({ [channel]: ['subscribe'] }),
      })}`
      return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
    },
    async publish(channel, notice) {
      const response = await fetch(`${HOST}/channels/${encodeURIComponent(channel)}/messages`, {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json' },
        body: JSON.stringify({ name: notice.type, data: JSON.stringify(notice), encoding: 'json' }),
        signal: AbortSignal.timeout(livePolicy.publishMs),
      })
      await response.body?.cancel()
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
    },
  }
}
