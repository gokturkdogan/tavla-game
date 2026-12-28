import { createHmac } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { Page, WebSocketRoute } from '@playwright/test'

/** Sağlayıcılı test sunucusunun anahtarı. Gerçek bir hesaba ait değildir. */
export const testKey = 'sinama.anahtar:yalniz-test-icin'

const fileOf = (channel: string, suffix = '') => new URL(`../../.artifacts/e2e-ably/${encodeURIComponent(channel)}${suffix}`, import.meta.url)
type Wire = { name: string; data: string; encoding: string }

/** Sunucunun bu kanala commit sonrası gönderdiği yayınlar. */
export const published = (channel: string): Wire[] =>
  (existsSync(fileOf(channel)) ? readFileSync(fileOf(channel), 'utf8').trim().split('\n').map(line => JSON.parse(line) as Wire) : [])

/** Kanalın yayınları sağlayıcıda hata alır. */
export const breakPublishing = (channel: string, broken: boolean) => (broken ? writeFileSync(fileOf(channel, '.bozuk'), '') : rmSync(fileOf(channel, '.bozuk'), { force: true }))

function capabilityOf(token: string): Record<string, string[]> | null {
  const [head, body, signature] = token.split('.')
  if (createHmac('sha256', testKey.split(':')[1]!).update(`${head}.${body}`).digest('base64url') !== signature) return null
  const claims = JSON.parse(Buffer.from(body!, 'base64url').toString()) as { exp: number; 'x-ably-capability': string }
  return claims.exp * 1000 > Date.now() ? JSON.parse(claims['x-ably-capability']) as Record<string, string[]> : null
}

/**
 * Ably'nin WebSocket tarafı. Gerçek istemci paketi bununla konuşur. Bağlanma, izin denetimi, mesaj ve kopma vardır,
 * sağlayıcının kendi gecikmesi, yeniden bağlanma sırası ve sınırları yoktur.
 */
export async function fakeAbly(page: Page) {
  const sockets = new Map<WebSocketRoute, Set<string>>()
  const sent = new Map<string, number>()
  const refused: string[] = []
  let refusing = false
  let held = false
  let count = 0

  const send = (socket: WebSocketRoute, message: object) => socket.send(JSON.stringify(message))
  const deliver = (channel: string, wire: Wire) => {
    for (const [socket, channels] of sockets) {
      if (channels.has(channel)) send(socket, { action: 15, channel, id: `m${++count}:0`, connectionId: 'c', timestamp: Date.now(), messages: [{ ...wire, id: `m${count}:0:0` }] })
    }
  }
  const relay = () => {
    if (held) return
    for (const channel of new Set([...sockets.values()].flatMap(channels => [...channels]))) {
      const all = published(channel)
      for (const wire of all.slice(sent.get(channel) ?? 0)) deliver(channel, wire)
      sent.set(channel, all.length)
    }
  }
  const timer = setInterval(relay, 40)
  page.on('close', () => clearInterval(timer))

  await page.route(url => /ably/.test(url.hostname), route => route.abort())
  await page.routeWebSocket(url => /ably/.test(url.hostname), socket => {
    const capability = capabilityOf(new URL(socket.url()).searchParams.get('access_token') ?? new URL(socket.url()).searchParams.get('accessToken') ?? '..')
    if (refusing || !capability) return void socket.close({ code: 1011 })
    sockets.set(socket, new Set())
    socket.onClose(() => { sockets.delete(socket) })
    socket.onMessage(raw => {
      const { action, channel } = JSON.parse(String(raw)) as { action: number; channel: string }
      if (action === 0) send(socket, { action: 0 })
      if (action === 7) send(socket, { action: 8 })
      if (action !== 10) return
      if (!capability[channel]?.includes('subscribe')) {
        refused.push(channel)
        return send(socket, { action: 9, channel, error: { code: 40160, statusCode: 401, message: 'izin yok' } })
      }
      // Abonelikten önceki yayınlar bu bağlantıya gelmez.
      sent.set(channel, published(channel).length)
      sockets.get(socket)!.add(channel)
      send(socket, { action: 11, channel, channelSerial: String(count), flags: 1 << 18 })
    })
    send(socket, { action: 4, connectionId: 'c', connectionDetails: { connectionKey: 'k', maxMessageSize: 65_536, maxFrameSize: 262_144, maxInboundRate: 50, connectionStateTtl: 120_000, maxIdleInterval: 15_000 } })
  })

  return {
    refused,
    /** Ekranın dinlediği kanallar. */
    channels: () => [...sockets.values()].flatMap(channels => [...channels]),
    /** Yayınlar bekletilir. Bırakılınca hepsi birden, geç gelir. */
    hold: (value: boolean) => { held = value },
    /** Yinelenen veya eski bildirim. */
    replay: (channel: string, from = 0) => { for (const wire of published(channel).slice(from)) deliver(channel, wire) },
    /** Bekleyen yayınlar kaybolur. */
    lose: (channel: string) => { sent.set(channel, published(channel).length) },
    cut: () => {
      refusing = true
      for (const socket of [...sockets.keys()]) {
        sockets.delete(socket)
        void socket.close({ code: 1011 })
      }
    },
    restore: () => { refusing = false },
  }
}
