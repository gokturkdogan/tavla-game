import { createECDH, randomBytes, randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { PushMessage } from '@/push'
import { signOut } from '@/server/account/api'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { friendships, pushDevices, rateLimit, session } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { getFriends, postFriend } from '@/server/friends/api'
import { serve } from '@/server/http'
import { deleteDevice, putDevice } from '@/server/push/api'
import type { PushTarget } from '@/server/push/sender'
import { rejection, testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
let services: Services
/** Telefonlara ulaşan bildirimler. */
let rang: { endpoint: string; message: PushMessage }[]
let late: Promise<void>[]
/** Aboneliği bitmiş ve bildirim sunucusu hata veren adresler. */
let gone: Set<string>, broken: Set<string>
let logged: unknown[][]
let count = 0

type Handler = (services: Services, request: Request, id: string) => Promise<Response>

function newPhone(): PushTarget {
  const own = createECDH('prime256v1')
  own.generateKeys()
  return { endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`, p256dh: own.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') }
}

/** Aynı oyuncunun yeni bir oturumu. İstekler rota işleyicilerinden geçer. */
async function signIn(email: string) {
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  const cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  const call = async (handler: Handler, method: string, body?: object, origin = baseUrl) => {
    const request = new Request(`${baseUrl}/api/cihaz`, { method, headers: { cookie, origin, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })
    const result = await serve(() => handler(services, request, ''))
    return { status: result.status, body: await result.json() as { hata?: string } }
  }
  return {
    userId: response.user.id, email, call,
    allow: (phone: object, origin?: string) => call(putDevice, 'PUT', phone, origin),
    silence: (origin?: string) => call(deleteDevice, 'DELETE', undefined, origin),
  }
}

async function signUp(dil: 'tr' | 'ru' = 'tr') {
  const device = await signIn(`cihaz${++count}@example.test`)
  const name = 'Çiğdem ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join('')
  await writeProfile(db.app, device.userId, { ad: name, avatar: 'tilki', dil })
  return { ...device, name }
}
type Person = Awaited<ReturnType<typeof signUp>>

let ali: Person, vera: Person
beforeEach(async () => {
  [rang, late, gone, broken, logged] = [[], [], new Set(), new Set(), []]
  vi.spyOn(console, 'error').mockImplementation((...args) => { logged.push(args) })
  services = {
    database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret), provider: null, baseUrl, mailer: null,
    notify: () => {}, later: work => { late.push(work) },
    push: {
      publicKey: 'acik-anahtar',
      send: async ({ endpoint }, text) => {
        if (gone.has(endpoint)) return false
        if (broken.has(endpoint)) throw new Error('HTTP 500')
        rang.push({ endpoint, message: JSON.parse(text) as PushMessage })
        return true
      },
    },
  }
  await db.app.delete(rateLimit)
  await db.app.delete(friendships);
  [ali, vera] = [await signUp(), await signUp('ru')]
})
afterEach(async () => {
  await Promise.all(late)
  vi.restoreAllMocks()
})

/** İstek gider ve yanıttan sonraki işler biter. */
async function ask(from: Person, to: Person) {
  expect((await from.call(postFriend, 'POST', { ad: to.name })).status).toBe(200)
  await Promise.all(late)
}
const reached = () => rang.map(({ endpoint }) => endpoint).sort()
const devicesOf = (userId: string) => db.app.select({ endpoint: pushDevices.endpoint }).from(pushDevices).innerJoin(session, eq(session.id, pushDevices.sessionId)).where(eq(session.userId, userId))

describe('bildirim', () => {
  test('istek alıcının izin verdiği her cihaza onun dilinde ulaşır, gönderene gitmez', async () => {
    const [own, phone, tablet] = [newPhone(), newPhone(), newPhone()]
    expect((await ali.allow(own)).status).toBe(200)
    expect((await vera.allow(phone)).status).toBe(200)
    expect((await (await signIn(vera.email)).allow(tablet)).status).toBe(200)
    await ask(ali, vera)
    expect(reached()).toEqual([phone.endpoint, tablet.endpoint].sort())
    for (const { message } of rang) {
      expect(message).toEqual({ text: expect.stringContaining(ali.name), path: '/profil?bolum=arkadaslar', locale: 'ru' })
      expect(message.text).toMatch(/заявк/i)
    }
    // Yinelenen istek telefonu yeniden çaldırmaz.
    await ask(ali, vera)
    expect(rang).toHaveLength(2)
  })

  test('biten abonelik silinir, hata veren cihaz ötekileri durdurmaz ve adres kayda düşmez', async () => {
    const [phone, old, down] = [newPhone(), newPhone(), newPhone()]
    await vera.allow(phone)
    for (const target of [old, down]) await (await signIn(vera.email)).allow(target)
    gone.add(old.endpoint)
    broken.add(down.endpoint)
    await ask(ali, vera)
    expect(reached()).toEqual([phone.endpoint])
    expect((await devicesOf(vera.userId)).map(({ endpoint }) => endpoint).sort()).toEqual([phone.endpoint, down.endpoint].sort())
    expect(logged).toEqual([['Telefon bildirimi gönderilemedi ·', 'HTTP 500']])
  })

  test('çıkan, kapatan ve süresi dolan oturumun cihazı haber almaz', async () => {
    const [left, muted, expired] = [await signIn(vera.email), await signIn(vera.email), vera]
    await left.allow(newPhone())
    await muted.allow(newPhone())
    expect((await left.call(signOut, 'POST')).status).toBe(200)
    expect((await muted.silence()).status).toBe(200)
    expect(await devicesOf(vera.userId)).toEqual([])
    await expired.allow(newPhone())
    await db.app.update(session).set({ expiresAt: new Date(Date.now() - 1_000) }).where(eq(session.userId, vera.userId))
    await ask(ali, vera)
    expect(rang).toEqual([])
  })

  test('bir oyuncunun telefonu günde en çok yirmi kez çalar, istekler yine gelir', async () => {
    await vera.allow(newPhone())
    for (let i = 0; i < 22; i++) await ask(await signUp(), vera)
    expect(rang).toHaveLength(20)
    expect((await vera.call(getFriends, 'GET')).body).toMatchObject({ received: expect.objectContaining({ length: 22 }) })
    expect(logged).toEqual([])
  }, 30_000)

  test('anahtar yoksa istek bildirimsiz gider', async () => {
    await vera.allow(newPhone())
    services = { ...services, push: null }
    await ask(ali, vera)
    expect([rang, logged]).toEqual([[], []])
  })
})

describe('cihaz kaydı', () => {
  test('oturum başına bir adres tutulur, telefon yeni oturum açana geçer', async () => {
    const [first, second] = [newPhone(), newPhone()]
    await vera.allow(first)
    await vera.allow(second)
    await vera.allow(second)
    expect(await devicesOf(vera.userId)).toEqual([{ endpoint: second.endpoint }])
    await ali.allow(second)
    expect([await devicesOf(vera.userId), await devicesOf(ali.userId)]).toEqual([[], [{ endpoint: second.endpoint }]])
  })

  test('aynı telefonu aynı anda iki oturum bildirirse tek kayıt kalır', async () => {
    const phone = newPhone()
    const answers = await Promise.all([ali, vera, ali, vera].map(person => person.allow(phone)))
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200])
    expect(await db.app.$count(pushDevices, eq(pushDevices.endpoint, phone.endpoint))).toBe(1)
  })

  test('bozuk veya yabancı adres, başka kök ve oturumsuz istek reddedilir', async () => {
    const phone = newPhone()
    for (const wrong of [{ ...phone, endpoint: 'https://kotu.test/gonder' }, { ...phone, p256dh: 'kisa' }, { endpoint: phone.endpoint }, { ...phone, fazla: '1' }]) {
      expect((await vera.allow(wrong)).status).toBe(400)
    }
    expect([(await vera.allow(phone, 'https://kotu.test')).status, (await vera.silence('https://kotu.test')).status]).toEqual([403, 403])
    for (const [handler, method] of [[putDevice, 'PUT'], [deleteDevice, 'DELETE']] as const) {
      const request = new Request(`${baseUrl}/api/cihaz`, { method, headers: { origin: baseUrl, 'content-type': 'application/json' }, ...(method === 'PUT' && { body: JSON.stringify(phone) }) })
      expect((await serve(() => handler(services, request))).status).toBe(401)
    }
    services = { ...services, push: null }
    expect((await vera.allow(phone)).status).toBe(400)
    expect(await devicesOf(vera.userId)).toEqual([])
  })

  test('bir oyuncu saatte en çok otuz kez değiştirir', async () => {
    for (let i = 0; i < 30; i++) await vera.silence()
    expect(await vera.allow(newPhone())).toMatchObject({ status: 429, body: { hata: 'cokIstek' } })
    expect((await ali.allow(newPhone())).status).toBe(200)
  })

  test('veritabanı olmayan oturuma cihaz yazmaz', async () => {
    expect(await rejection(db.app.insert(pushDevices).values({ sessionId: 'yok', ...newPhone() }).then(() => {}))).toMatch(/^23503 /)
  })
})
