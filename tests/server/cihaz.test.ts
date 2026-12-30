import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPush, encrypt, readTarget } from '@/server/push/sender'

const SUBJECT = 'https://sedef.example'
const bytes = (value: string) => Buffer.from(value, 'base64url')
const logged: unknown[][] = []

/** Aboneliği açan telefon. İletiyi kendi gizli anahtarıyla çözer. */
function phone(endpoint = 'https://fcm.googleapis.com/fcm/send/abc:DEF') {
  const own = createECDH('prime256v1')
  const auth = randomBytes(16)
  const point = own.generateKeys()
  return {
    target: { endpoint, p256dh: point.toString('base64url'), auth: auth.toString('base64url') },
    read(body: Buffer) {
      const [salt, size, sender, rest] = [body.subarray(0, 16), body.readUInt32BE(16), body.subarray(21, 21 + body[20]!), body.subarray(21 + body[20]!)]
      const derive = (secret: Buffer, extra: Buffer, info: string | Buffer, length: number) => Buffer.from(hkdfSync('sha256', secret, extra, info, length))
      const secret = derive(own.computeSecret(sender), auth, Buffer.concat([Buffer.from('WebPush: info\0'), point, sender]), 32)
      const decipher = createDecipheriv('aes-128-gcm', derive(secret, salt, 'Content-Encoding: aes128gcm\0', 16), derive(secret, salt, 'Content-Encoding: nonce\0', 12))
      decipher.setAuthTag(rest.subarray(-16))
      const plain = Buffer.concat([decipher.update(rest.subarray(0, -16)), decipher.final()])
      expect(rest.length).toBeLessThanOrEqual(size)
      expect(plain.at(-1)).toBe(2)
      return plain.subarray(0, -1).toString('utf8')
    },
  }
}

const newKey = () => {
  const pair = createECDH('prime256v1')
  pair.generateKeys()
  return pair.getPrivateKey('base64url').padStart(43, 'A')
}

beforeEach(() => {
  logged.length = 0
  vi.spyOn(console, 'error').mockImplementation((...args) => { logged.push(args) })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('şifreleme', () => {
  it('RFC 8291 ekindeki örnekle bayt bayt aynıdır', () => {
    const body = encrypt('When I grow up, I want to be a watermelon', {
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    }, { salt: bytes('DGv6ra1nlYgDCS1FRnbzlw'), privateKey: bytes('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw') })
    expect(body.toString('base64url')).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    )
  })

  it('yalnız abone olan telefon açar, aynı yazı her seferinde başka görünür', () => {
    const mine = phone()
    const text = 'Şükrü sana arkadaşlık isteği gönderdi. Новая заявка'
    const [first, second] = [encrypt(text, mine.target), encrypt(text, mine.target)]
    expect(mine.read(first)).toBe(text)
    expect(mine.read(second)).toBe(text)
    expect(first.equals(second)).toBe(false)
    expect(() => phone().read(first)).toThrow()
  })
})

describe('abonelik adresi', () => {
  const { target } = phone()
  const known = [
    'https://fcm.googleapis.com/fcm/send/abc:DEF', 'https://updates.push.services.mozilla.com/wpush/v2/gAAA',
    'https://web.push.apple.com/QGub', 'https://wns2-par02p.notify.windows.com/w/?token=BQYA',
  ]
  it.each(known)('%s tanınır', endpoint => {
    expect(readTarget({ ...target, endpoint })).toEqual({ ...target, endpoint })
  })

  it.each([
    'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a:b@fcm.googleapis.com/x', 'https://fcm.googleapis.com.kotu.example/x',
    'https://kotufcm.googleapis.com/x', 'https://kotupush.apple.com/x', 'https://fcm.googleapis.com@127.0.0.1/x', 'https://169.254.169.254/latest', 'https://localhost/x', 'adres', '',
    `https://fcm.googleapis.com/${'a'.repeat(1100)}`,
  ])('sunucunun istek atmayacağı adres reddedilir · %s', endpoint => {
    expect(readTarget({ ...target, endpoint })).toBeNull()
  })

  it('bozuk veya eğri dışındaki anahtar reddedilir', () => {
    const outside = Buffer.alloc(65, 1)
    outside[0] = 4
    for (const p256dh of ['', 'kısa', target.p256dh.slice(1), outside.toString('base64url')]) expect(readTarget({ ...target, p256dh }), p256dh).toBeNull()
    for (const auth of ['', 'AAAA', `${target.auth}A`, '!'.repeat(22)]) expect(readTarget({ ...target, auth }), auth).toBeNull()
  })
})

describe('gönderim', () => {
  const answer = (status: number) => {
    const sent = vi.fn<typeof fetch>(async () => new Response(null, { status }))
    vi.stubGlobal('fetch', sent)
    return sent
  }

  it('imzalı ve şifreli gider, yönlendirme izlenmez, süre sınırlıdır', async () => {
    const mine = phone()
    const push = createPush(newKey(), SUBJECT, () => 1_700_000_000_900)!
    const sent = answer(201)
    expect(await push.send(mine.target, 'gizli yazı')).toBe(true)
    const [url, init] = sent.mock.calls[0]!
    const headers = new Headers(init!.headers)
    expect(url).toBe(mine.target.endpoint)
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual' })
    expect(init!.signal).toBeInstanceOf(AbortSignal)
    expect(headers.get('content-encoding')).toBe('aes128gcm')
    expect(Number(headers.get('ttl'))).toBeGreaterThan(0)
    expect(mine.read(Buffer.from(init!.body as Uint8Array))).toBe('gizli yazı')

    const [, head, body, signature, key] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(headers.get('authorization')!)!
    const read = (part: string) => JSON.parse(bytes(part).toString()) as unknown
    expect(read(head!)).toEqual({ typ: 'JWT', alg: 'ES256' })
    expect(read(body!)).toEqual({ aud: 'https://fcm.googleapis.com', exp: 1_700_000_000 + 12 * 60 * 60, sub: SUBJECT })
    expect(key).toBe(push.publicKey)
    const point = bytes(push.publicKey)
    const publicKey = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } })
    expect(verify('sha256', Buffer.from(`${head}.${body}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, bytes(signature!))).toBe(true)
  })

  it('biten abonelik false döner, başka her yanıt hata atar', async () => {
    const push = createPush(newKey(), SUBJECT)!
    for (const status of [404, 410]) {
      answer(status)
      expect(await push.send(phone().target, 'x')).toBe(false)
    }
    for (const status of [302, 403, 429, 500]) {
      answer(status)
      await expect(push.send(phone().target, 'x')).rejects.toThrow(`HTTP ${status}`)
    }
  })

  it('anahtar yoksa sessizce, biçimsizse uyararak kapanır, değeri yazmaz', () => {
    expect(createPush(undefined, SUBJECT)).toBeNull()
    expect(createPush('  ', SUBJECT)).toBeNull()
    expect(logged).toEqual([])
    // Sıfır ve eğrinin mertebesinden büyük sayı geçerli anahtar değildir.
    for (const broken of ['cok-gizli', `${newKey()}A`, 'A'.repeat(43), `${'_'.repeat(42)}8`]) expect(createPush(broken, SUBJECT), broken).toBeNull()
    expect(logged).toHaveLength(4)
    expect(JSON.stringify(logged)).not.toContain('cok-gizli')
  })
})
