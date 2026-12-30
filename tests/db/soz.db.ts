import { randomUUID } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { beforeEach, expect, test } from 'vitest'
import type { MatchNews, Say } from '@/play/match-view'
import { SAY_GAP_MS } from '@/says'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { matches, matchSays } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { serve } from '@/server/http'
import type { Change } from '@/server/live/notify'
import { getMatch, postRematch } from '@/server/match/api'
import { postSay } from '@/server/match/says'
import { createMatch, lockMatch, recordEvents } from '@/server/match/store'
import { rejection, testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
let services: Services
let heard: Change[]
let count = 0

type Reply = { status: number; retry: string | null; body: Partial<MatchNews> & { hata?: string } }

/** Gerçek oturum çerezi taşıyan oyuncu. İstekler rota işleyicilerinden geçer. */
async function signUp() {
  const email = `soz${++count}@example.test`
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  const userId = response.user.id
  await writeProfile(db.app, userId, { ad: 'Sohbet ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join(''), avatar: 'tilki', dil: 'tr' })
  const cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  const call = async (handler: typeof postSay, match: string, { body, query = '', origin = baseUrl }: { body?: object; query?: string; origin?: string }): Promise<Reply> => {
    const request = new Request(`${baseUrl}/api/deneme${query}`, { method: body ? 'POST' : 'GET', headers: { cookie, origin, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })
    const result = await serve(() => handler(services, request, match))
    return { status: result.status, retry: result.headers.get('retry-after'), body: await result.json() as Reply['body'] }
  }
  return {
    userId,
    say: (say: unknown, { match = id, origin = baseUrl } = {}) => call(postSay, match, { body: { say }, origin }),
    send: (body: object) => call(postSay, id, { body }),
    news: (query: string) => call(getMatch, id, { query }),
    vote: (accept: boolean) => call(postRematch, id, { body: { accept } }),
  }
}
type Person = Awaited<ReturnType<typeof signUp>>

let ali: Person, vera: Person, id: string
beforeEach(async () => {
  heard = []
  services = {
    database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret),
    mailer: null, provider: null, notify: change => { heard.push(change) }, push: null, later: () => {}, baseUrl,
  };
  [ali, vera] = [await signUp(), await signUp()]
  id = await transact(db.app, tx => createMatch(tx, { A: ali.userId, B: vera.userId }))
})

/** Koltuğun son sözünü geçmişe çeker, bekleme süresi gerçekten beklenmez. */
const age = (ms: number) => db.app.update(matchSays).set({ saidAt: sql`${matchSays.saidAt} - ${ms} * interval '1 millisecond'` }).where(eq(matchSays.matchId, id))
const lines = (says: readonly Say[] | undefined) => says?.map(({ seat, say, no }) => `${seat}${no} ${say}`)

test('söz iki oyuncuya da ulaşır, maçın sürümünü değiştirmez ve kimlik taşımaz', async () => {
  const before = (await vera.news('')).body.match!
  expect(before.says).toEqual([])

  const sent = await ali.say('guzel-hamle')
  expect(sent).toMatchObject({ status: 200, body: { says: [{ seat: 'A', say: 'guzel-hamle', no: 1 }] } })
  expect(sent.body.says![0]!.ageMs).toBeLessThan(SAY_GAP_MS)
  expect(heard).toEqual([{ type: 'say', id }])
  expect(JSON.stringify(sent.body)).not.toContain(ali.userId)

  const query = (soz: number) => `?after=${before.revision}&ikram=0&soz=${soz}`
  const news = (await vera.news(query(0))).body
  expect(news.revision).toBe(before.revision)
  expect(lines(news.says)).toEqual(['A1 guzel-hamle'])
  // Sayı aynıysa yanıt sözsüzdür.
  expect((await vera.news(query(1))).body.says).toBeUndefined()

  await vera.say('ates')
  expect(lines((await ali.news('')).body.match!.says)?.sort()).toEqual(['A1 guzel-hamle', 'B1 ates'])
})

test('beş saniye dolmadan ikinci söz geçmez, rakibi bekletmez, dolunca geçer', async () => {
  await ali.say('selam')
  await age(1_500)
  expect(await ali.say('ates')).toEqual({ status: 429, retry: '4', body: { hata: 'sozErken', saniye: 4 } })
  expect((await vera.say('selam')).status).toBe(200)
  expect(heard).toHaveLength(2)

  await age(SAY_GAP_MS - 1_500)
  expect(lines((await ali.say('ates')).body.says)?.sort()).toEqual(['A2 ates', 'B1 selam'])
  expect(await db.app.$count(matchSays, eq(matchSays.matchId, id))).toBe(2)
})

test('aynı anda gelen sözlerden yalnız biri geçer', async () => {
  for (const no of [1, 2]) {
    const replies = await Promise.all(['selam', 'ates', 'eyvah', 'alkis', 'sevgi'].map(say => ali.say(say)))
    expect(replies.map(({ status }) => status).sort()).toEqual([200, 429, 429, 429, 429])
    expect((await db.app.select({ no: matchSays.no }).from(matchSays).where(eq(matchSays.matchId, id)))).toEqual([{ no }])
    expect(heard).toHaveLength(no)
    await age(SAY_GAP_MS)
  }
})

test('serbest metin, yabancı kaynak ve maçta olmayan kişi söz yazamaz', async () => {
  const stranger = await signUp()
  for (const say of ['Merhaba, bana yaz', '', 7, null, { id: 'selam' }]) {
    expect(await ali.say(say)).toMatchObject({ status: 400, body: { hata: expect.any(String) } })
  }
  expect((await ali.send({ say: 'selam', metin: 'gizli' })).status).toBe(400)
  expect((await ali.say('selam', { origin: 'https://kotu.example' })).status).toBe(403)
  for (const [person, match] of [[stranger, id], [ali, randomUUID()], [ali, 'bozuk']] as const) {
    expect(await person.say('selam', { match })).toMatchObject({ status: 404, body: { hata: 'macYok' } })
  }
  expect(await db.app.$count(matchSays, eq(matchSays.matchId, id))).toBe(0)
  expect(heard).toEqual([])
})

test('biten maçta da konuşulur, rövanş yanıtı sözleri taşır', async () => {
  await transact(db.app, async tx => recordEvents(tx, (await lockMatch(tx, id))!, [{ type: 'resign', player: 'A', kind: 'normal' }], new Date()))
  expect((await db.app.select({ status: matches.status }).from(matches).where(eq(matches.id, id)))[0]!.status).not.toBe('active')
  expect((await ali.say('iyi-oyundu')).status).toBe(200)
  const { status, body } = await vera.vote(true)
  expect([status, lines(body.says)]).toEqual([200, ['A1 iyi-oyundu']])
})

test('tablo tek satır, bilinen biçim ve gerçek koltuk ister', async () => {
  const put = (seat: 'A' | 'B', fields: object = {}, matchId = id) => db.app.insert(matchSays).values({ matchId, seat, sayId: 'selam', saidAt: new Date(), ...fields })
  await put('A')
  expect(await rejection(put('A'))).toBe('23505 match_says_pkey')
  expect(await rejection(put('B', { sayId: 'Merhaba, bana yaz' }))).toBe('23514 match_says_say_id_check')
  expect(await rejection(put('B', { no: 0 }))).toBe('23514 match_says_no_check')
  expect(await rejection(put('A', {}, randomUUID()))).toBe('23503 match_says_player_fkey')
})
