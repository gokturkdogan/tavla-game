import { randomUUID } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { FriendAnswer, FriendBook, LobbyNews, Profiles } from '@/friends'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { friendships, rateLimit, wallets } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { deleteFriend, getFriends, postFriend, putAlerts, putFriend } from '@/server/friends/api'
import { serve } from '@/server/http'
import type { Change } from '@/server/live/notify'
import { getLobby } from '@/server/lobby/api'
import { friendRequestMail } from '@/server/mail/friend-request'
import type { Mail } from '@/server/mail/letter'
import { getPlayers } from '@/server/match/api'
import { createMatch } from '@/server/match/store'
import { rejection, testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
let services: Services
let heard: Change[]
let outbox: Mail[]
/** Yanıttan sonraya bırakılan işler. Gerçekte yanıt onları beklemez. */
let late: Promise<void>[]
let mailFails = false
let count = 0

type Body = Partial<FriendAnswer & FriendBook & LobbyNews & Profiles & { hata: string }>
type Handler = (services: Services, request: Request, id: string) => Promise<Response>

/** Gerçek oturum çerezi taşıyan oyuncu. İstekler rota işleyicilerinden geçer. */
async function signUp(dil: 'tr' | 'ru' = 'tr') {
  const email = `arkadas${++count}@example.test`
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  const userId = response.user.id
  const name = 'Şükrü ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join('')
  await writeProfile(db.app, userId, { ad: name, avatar: 'tilki', dil })
  const cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  const call = async (handler: Handler, method = 'GET', body?: object, { id = '', origin = baseUrl } = {}): Promise<{ status: number; body: Body; text: string }> => {
    const request = new Request(`${baseUrl}/api/deneme`, { method, headers: { cookie, origin, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })
    const result = await serve(() => handler(services, request, id))
    expect(result.headers.get('cache-control')).toBe('no-store')
    const text = await result.text()
    return { status: result.status, body: JSON.parse(text) as Body, text }
  }
  return {
    userId, email, name, call,
    ask: (body: object) => call(postFriend, 'POST', body),
    accept: (id: string) => call(putFriend, 'PUT', undefined, { id }),
    remove: (id: string) => call(deleteFriend, 'DELETE', undefined, { id }),
    book: async () => (await call(getFriends)).body as FriendBook,
  }
}
type Person = Awaited<ReturnType<typeof signUp>>

let ali: Person, vera: Person
beforeEach(async () => {
  [heard, outbox, late, mailFails] = [[], [], [], false]
  services = {
    database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret), provider: null, baseUrl,
    mailer: async mail => { if (mailFails) throw new Error('kapalı'); outbox.push(mail) },
    notify: change => { heard.push(change) }, push: null, later: work => { late.push(work) },
  }
  await db.app.delete(rateLimit);
  [ali, vera] = [await signUp(), await signUp('ru')]
})

// Bitmemiş e-posta işi sonraki testin kutusuna düşmez.
afterEach(async () => { await Promise.all(late) })

const names = (list: readonly { name: string }[] | undefined) => list?.map(({ name }) => name)
const requestId = async (person: Person) => (await person.book()).received[0]!.id

describe('istek', () => {
  test('adla gider, alıcıya kendi dilinde bir e-posta ve bildirim ulaşır, kabulle iki listeye de girer', async () => {
    // Ad büyük küçük harf ve Türkçe işaret farkına bakmadan bulunur.
    const sent = await ali.ask({ ad: `  ${vera.name.toLocaleUpperCase('tr')} ` })
    expect(sent.body).toMatchObject({ bond: 'sent', book: { friends: [], received: [], sent: [{ name: vera.name, points: 0 }] } })
    expect(heard).toEqual([{ type: 'friend', userId: vera.userId }])
    await Promise.all(late)
    expect(outbox).toEqual([friendRequestMail(vera.email, ali.name, 'ru')])
    expect((await vera.call(getLobby)).body).toEqual({ place: { kind: 'idle' }, alerts: [{ id: await requestId(vera), kind: 'request', name: ali.name, avatar: 'tilki', frame: null, effect: null, at: expect.any(String), fresh: true }] })

    const accepted = await vera.accept(await requestId(vera))
    expect(accepted.body).toMatchObject({ bond: 'friends', book: { friends: [{ name: ali.name }], received: [], sent: [] } })
    expect(heard.at(-1)).toEqual({ type: 'friend', userId: ali.userId })
    expect(await ali.book()).toMatchObject({ friends: [{ name: vera.name }], received: [], sent: [] })
    expect((await vera.call(getLobby)).body.alerts).toEqual([])
    await Promise.all(late)
    expect(outbox).toHaveLength(1)
  })

  test('yinelenen istek yeni kayıt, bildirim ve e-posta üretmez', async () => {
    for (let i = 0; i < 2; i++) expect((await ali.ask({ ad: vera.name })).body.bond).toBe('sent')
    await Promise.all(late)
    expect([(await vera.book()).received.length, heard.length, outbox.length]).toEqual([1, 1, 1])
  })

  test('karşı tarafın isteği bekliyorsa istek kabul sayılır', async () => {
    await ali.ask({ ad: vera.name })
    expect((await vera.ask({ ad: ali.name })).body).toMatchObject({ bond: 'friends', book: { friends: [{ name: ali.name }], received: [], sent: [] } })
    await Promise.all(late)
    expect(outbox).toHaveLength(1)
  })

  test('aynı anda birbirine istek atanlar tek kayıtla arkadaş olur', async () => {
    for (let round = 0; round < 8; round++) {
      const [left, right] = [await signUp(), await signUp()]
      const bonds = await Promise.all([left.ask({ ad: right.name }), right.ask({ ad: left.name })])
      expect(bonds.map(({ body }) => body.bond).sort()).toEqual(['friends', 'sent'])
      expect([names((await left.book()).friends), names((await right.book()).friends)]).toEqual([[right.name], [left.name]])
    }
  })

  test('maçtan gönderilir, yalnız o maçın oyuncusu gönderebilir ve profil bağı gösterir', async () => {
    const id = await transact(db.app, tx => createMatch(tx, { A: ali.userId, B: vera.userId }))
    const stranger = await signUp()
    for (const [person, mac] of [[stranger, id], [ali, randomUUID()], [ali, 'bozuk']] as const) {
      expect(await person.ask({ mac })).toMatchObject({ status: 404, body: { hata: 'macYok' } })
    }
    expect((await vera.ask({ mac: id })).body).toMatchObject({ bond: 'sent', book: { sent: [{ name: ali.name }] } })
    const bond = async (person: Person) => (await person.call(getPlayers, 'GET', undefined, { id })).body.bond
    expect([await bond(vera), await bond(ali)]).toEqual(['sent', 'received'])
    await ali.ask({ mac: id })
    expect([await bond(vera), await bond(ali)]).toEqual(['friends', 'friends'])
  })

  test('bozuk gövde, bilinmeyen ad ve kendi adı reddedilir', async () => {
    for (const body of [{}, { ad: 4 }, { ad: vera.name, mac: 'x' }, { userId: vera.userId }]) expect(await ali.ask(body)).toMatchObject({ status: 400, body: { hata: 'beklenmeyen' } })
    for (const ad of ['', 'Kimse Yok', '<b>', 'x'.repeat(500)]) expect(await ali.ask({ ad })).toMatchObject({ status: 404, body: { hata: 'oyuncuYok' } })
    expect(await ali.ask({ ad: ali.name })).toMatchObject({ status: 400, body: { hata: 'kendinOlmaz' } })
    expect([heard, late]).toEqual([[], []])
  })
})

describe('bağ', () => {
  test('isteği yalnız alıcısı kabul eder, ilişkisi olmayan silemez', async () => {
    await ali.ask({ ad: vera.name })
    const [id, stranger] = [await requestId(vera), await signUp()]
    for (const work of [ali.accept(id), stranger.accept(id), vera.accept(randomUUID()), vera.accept('bozuk')]) {
      expect(await work).toMatchObject({ status: 404, body: { hata: 'istekBitti' } })
    }
    heard = []
    expect((await stranger.remove(id)).body).toMatchObject({ bond: 'none' })
    expect([heard, (await vera.book()).received.length]).toEqual([[], 1])
  })

  test('iki taraf da bitirebilir, öteki tarafa söylenir ve yinelenen silme hata değildir', async () => {
    for (const [remover, other] of [[ali, vera], [vera, ali]] as const) {
      await ali.ask({ ad: vera.name })
      const id = await requestId(vera)
      await vera.accept(id)
      heard = []
      for (let i = 0; i < 2; i++) expect(await remover.remove(id)).toMatchObject({ status: 200, body: { bond: 'none', book: { friends: [], received: [], sent: [] } } })
      expect(heard).toEqual([{ type: 'friend', userId: other.userId }])
      expect((await other.book()).friends).toEqual([])
    }
  })

  test('arkadaşlar puana, istekler yeniden eskiye sıralanır ve yanıtlar kimlik taşımaz', async () => {
    const people = [await signUp(), await signUp(), await signUp(), await signUp()]
    for (const [index, person] of people.entries()) {
      await db.app.insert(wallets).values({ userId: person.userId, gold: 0, points: [5, 90, 40, 0][index]! })
      await person.ask({ ad: ali.name })
      if (index < 2) await ali.ask({ ad: person.name })
    }
    const [mine, lobby] = [await ali.call(getFriends), await ali.call(getLobby)]
    expect(names(mine.body.friends)).toEqual([people[1]!.name, people[0]!.name])
    expect(names(mine.body.received)).toEqual([people[3]!.name, people[2]!.name])
    expect(names(lobby.body.alerts)).toEqual([people[3]!.name, people[2]!.name])
    expect(Object.keys(mine.body.friends![0]!).sort()).toEqual(['avatar', 'effect', 'frame', 'id', 'name', 'points'])
    for (const { text } of [mine, lobby]) {
      expect(text).not.toContain('@')
      for (const { userId } of [ali, ...people]) expect(text).not.toContain(userId)
    }
  })

  test('veritabanı kendine arkadaşlığı ve ters yönde ikinci kaydı kabul etmez', async () => {
    const add = (senderId: string, receiverId: string) => rejection(db.app.insert(friendships).values({ senderId, receiverId }).then(() => {}))
    expect(await add(ali.userId, ali.userId)).toBe('23514 friendships_pair_check')
    await ali.ask({ ad: vera.name })
    expect(await add(vera.userId, ali.userId)).toBe('23505 friendships_pair_key')
    expect(await rejection(db.app.update(friendships).set({ receiverId: ali.userId }).where(eq(friendships.senderId, ali.userId)).then(() => {}))).toBe('42501')
  })
})

describe('bildirim', () => {
  const alerts = async (person: Person) => (await person.call(getLobby)).body.alerts!.map(({ kind, name, fresh }) => [kind, name, fresh])
  const see = async (person: Person) => (await person.call(putAlerts, 'PUT')).body.alerts!.map(({ kind, name, fresh }) => [kind, name, fresh])

  test('kabul haberi isteği gönderene gider ve panel açılınca görüldü sayılır', async () => {
    await ali.ask({ ad: vera.name })
    await vera.accept(await requestId(vera))
    // Karşı taraf kendi panelini açınca gönderenin haberi görülmüş sayılmaz.
    expect([await alerts(vera), await see(vera)]).toEqual([[], []])
    expect(await alerts(ali)).toEqual([['accepted', vera.name, true]])
    expect(await see(ali)).toEqual([['accepted', vera.name, false]])
    expect((await ali.book()).alerts).toMatchObject([{ kind: 'accepted', fresh: false }])
  })

  test('yanıt bekleyen istek görülünce de sayılır, en üstte durur ve yanıtlanınca kalkar', async () => {
    const third = await signUp()
    await third.ask({ ad: ali.name })
    await ali.ask({ ad: vera.name })
    await vera.accept(await requestId(vera))
    expect(await see(ali)).toEqual([['request', third.name, true], ['accepted', vera.name, false]])
    expect((await ali.remove(await requestId(ali))).body.book!.alerts).toMatchObject([{ kind: 'accepted' }])
    // Reddedilen isteğin sahibine haber gitmez.
    expect(await alerts(third)).toEqual([])
  })

  test('biten arkadaşlığın ve otuz günü geçen kabulün haberi kalkar', async () => {
    await ali.ask({ ad: vera.name })
    await vera.accept(await requestId(vera))
    await db.app.update(friendships).set({ acceptedAt: sql`now() - interval '29 days'` }).where(eq(friendships.senderId, ali.userId))
    expect(await alerts(ali)).toHaveLength(1)
    await db.app.update(friendships).set({ acceptedAt: sql`now() - interval '31 days'` }).where(eq(friendships.senderId, ali.userId))
    expect(await alerts(ali)).toEqual([])
    const third = await signUp()
    await ali.ask({ ad: third.name })
    await third.accept(await requestId(third))
    await third.remove((await third.book()).friends[0]!.id)
    expect(await alerts(ali)).toEqual([])
  })
})

describe('sınır', () => {
  test('reddedilen istek günde üç kez yinelenir, e-posta yalnız ilkinde gider', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await ali.ask({ ad: vera.name })).status).toBe(200)
      await vera.remove(await requestId(vera))
    }
    expect(await ali.ask({ ad: vera.name })).toMatchObject({ status: 429, body: { hata: 'cokIstek' } })
    await Promise.all(late)
    expect([(await vera.book()).received, outbox.length]).toEqual([[], 1])
  })

  test('bir oyuncu günde en çok on istek e-postası alır, istekleri yine görür', async () => {
    for (let i = 0; i < 12; i++) {
      await (await signUp()).ask({ ad: vera.name })
      await Promise.all(late)
    }
    expect([(await vera.book()).received.length, outbox.length]).toEqual([12, 10])
  })

  test('e-posta gitmezse veya posta kapalıysa istek durur', async () => {
    mailFails = true
    expect((await ali.ask({ ad: vera.name })).status).toBe(200)
    await Promise.all(late)
    services = { ...services, mailer: null }
    expect((await (await signUp()).ask({ ad: vera.name })).status).toBe(200)
    await Promise.all(late)
    expect([(await vera.book()).received.length, outbox.length]).toEqual([2, 0])
  })

  test('oturum ve kendi kökü olmadan hiçbir bağ değişmez', async () => {
    await ali.ask({ ad: vera.name })
    const id = await requestId(vera)
    for (const [handler, method, body] of [[postFriend, 'POST', { ad: ali.name }], [putFriend, 'PUT', undefined], [deleteFriend, 'DELETE', undefined], [putAlerts, 'PUT', undefined]] as const) {
      expect((await vera.call(handler, method, body, { id, origin: 'https://kotu.test' })).status).toBe(403)
      const request = new Request(`${baseUrl}/api/deneme`, { method, headers: { origin: baseUrl, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })
      expect((await serve(() => handler(services, request, id))).status).toBe(401)
    }
    expect((await serve(() => getFriends(services, new Request(baseUrl)))).status).toBe(401)
    expect(await vera.book()).toMatchObject({ friends: [], received: [{ id }] })
  })
})
