import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { livePolicy } from '@/live/policy'
import { createAbly } from '@/server/live/ably'
import { channelOf, createNotify } from '@/server/live/notify'

const KEY = 'uygulama.anahtar:cok-gizli'
const digest = (...parts: string[]) => `ozet(${parts.join(',')})`
const logged: unknown[][] = []

beforeEach(() => {
  logged.length = 0
  vi.spyOn(console, 'error').mockImplementation((...args) => { logged.push(args) })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Ably izni', () => {
  it('tek kanalı yalnız dinleyen, kısa ömürlü ve doğru imzalı JWT verir', () => {
    const token = createAbly(KEY, () => 1_700_000_000_900)!.grant('mac:1')
    const [head, body, signature] = token.split('.') as [string, string, string]
    const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString()) as unknown
    expect(read(head)).toEqual({ typ: 'JWT', alg: 'HS256', kid: 'uygulama.anahtar' })
    expect(read(body)).toEqual({ iat: 1_700_000_000, exp: 1_700_000_000 + livePolicy.grantSeconds, 'x-ably-capability': '{"mac:1":["subscribe"]}' })
    expect(signature).toBe(createHmac('sha256', 'cok-gizli').update(`${head}.${body}`).digest('base64url'))
  })

  it('anahtar yoksa sessizce, biçimsizse uyararak kapanır, değeri yazmaz', () => {
    expect(createAbly(undefined)).toBeNull()
    expect(createAbly('  ')).toBeNull()
    expect(logged).toEqual([])
    for (const broken of ['cok-gizli', 'a.b:', ':cok-gizli', 'a:cok-gizli', 'a.b:cok-gizli:x']) expect(createAbly(broken), broken).toBeNull()
    expect(logged).toHaveLength(5)
    expect(JSON.stringify(logged)).not.toContain('cok-gizli')
  })
})

describe('yayın', () => {
  const match = { type: 'match', id: '1', revision: 4 } as const

  it('yalnız tür, kimlik ve sürüm gider, süre sınırlıdır', async () => {
    const sent = vi.fn<typeof fetch>(async () => new Response(null, { status: 201 }))
    vi.stubGlobal('fetch', sent)
    await createAbly(KEY)!.publish('mac:1', match)
    const [url, init] = sent.mock.calls[0]!
    expect(url).toBe('https://main.realtime.ably.net/channels/mac%3A1/messages')
    expect(new Headers(init!.headers).get('authorization')).toBe(`Basic ${Buffer.from(KEY).toString('base64')}`)
    expect(init!.signal).toBeInstanceOf(AbortSignal)
    const body = JSON.parse(init!.body as string) as { data: string }
    expect(JSON.parse(body.data)).toEqual(match)
  })

  it('oyuncunun yerini kendi kanalına söyler, kimliğini mesaja yazmaz', async () => {
    const publish = vi.fn(async () => {})
    const kept: Promise<void>[] = []
    createNotify({ grant: () => '', publish }, digest, work => kept.push(work))({ type: 'place', userId: 'kisi-7' })
    await Promise.all(kept)
    expect(publish).toHaveBeenCalledExactlyOnceWith('oyuncu:ozet(kanal,kisi-7)', { type: 'place' })
    expect(channelOf({ type: 'match', id: '1' }, 'kisi-7', digest)).toBe('mac:1')
  })

  it('başarısız yayın atmaz, yalnız hatanın türünü yazar', async () => {
    const kept: Promise<void>[] = []
    vi.stubGlobal('fetch', async () => new Response('{"error":"cok-gizli"}', { status: 401 }))
    const notify = createNotify(createAbly(KEY), digest, work => kept.push(work))
    expect(() => notify(match)).not.toThrow()
    await Promise.all(kept)
    vi.stubGlobal('fetch', async () => { throw new TypeError('cok-gizli adres') })
    notify(match)
    await Promise.all(kept)
    expect(logged).toEqual([['Bildirim gönderilemedi ·', 'HTTP 401'], ['Bildirim gönderilemedi ·', 'TypeError']])
  })

  it('sağlayıcı yoksa hiçbir iş açmaz', () => {
    const keep = vi.fn()
    createNotify(null, digest, keep)(match)
    expect(keep).not.toHaveBeenCalled()
  })
})
