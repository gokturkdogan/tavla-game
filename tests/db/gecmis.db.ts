import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { beforeAll, expect, test } from 'vitest'
import type { Color } from '@/game'
import { appendPage } from '@/play/history'
import type { MatchEvent, MatchHistory } from '@/play/match-view'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { matches } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { serve } from '@/server/http'
import { silent } from '@/server/live/notify'
import { getHistory } from '@/server/match/api'
import { HISTORY_PAGE, readHistory } from '@/server/match/history'
import { createMatch, lockMatch, recordEvents } from '@/server/match/store'
import { testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
const names = ['Işıl Deneme', 'Вера Проба', 'Üçüncü Kişi']

let services: Services
let people: { id: string; email: string; cookie: string }[]
beforeAll(async () => {
  services = { database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret), mailer: null, provider: null, notify: silent, push: null, later: () => {}, baseUrl }
  people = []
  for (const [index, ad] of names.entries()) {
    const email = `gecmis${index}@example.test`
    const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
    const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
    await writeProfile(db.app, response.user.id, { ad, avatar: 'tilki', dil: 'tr' })
    people.push({ id: response.user.id, email, cookie: headers.getSetCookie().map(line => line.split(';')[0]).join('; ') })
  }
})

const start = Date.now() + 60_000
const opening: MatchEvent = { type: 'opening', dice: { A: 6, B: 1 } }
/** `loser` kaybeder. `at` saniyesi aynı olan maçlar aynı anda biter. */
async function finished(A: number, B: number, loser: Color, at: number, end: Pick<Extract<MatchEvent, { kind: unknown }>, 'type' | 'kind'> = { type: 'resign', kind: 'normal' }): Promise<string> {
  return transact(db.app, async tx => {
    const id = await createMatch(tx, { A: people[A]!.id, B: people[B]!.id })
    await recordEvents(tx, (await lockMatch(tx, id))!, [opening, { ...end, player: loser }], new Date())
    // Bitiş anını veritabanı yazar, aynı anda bitenleri test belirler.
    await tx.update(matches).set({ finishedAt: new Date(start + at * 1000) }).where(eq(matches.id, id))
    return id
  })
}
async function get(person: number | null, query = '') {
  const headers = person === null ? undefined : { cookie: people[person]!.cookie }
  const response = await serve(() => getHistory(services, new Request(`${baseUrl}/api/matches${query}`, { headers })))
  const text = await response.text()
  return { status: response.status, cache: response.headers.get('cache-control'), text, body: JSON.parse(text) as MatchHistory & { hata?: string } }
}

test('biten maçı olmayan oyuncu boş liste alır, oturumsuz ve bozuk istek geri döner', async () => {
  expect(await get(0)).toMatchObject({ status: 200, body: { played: 0, won: 0, matches: [], next: null } })
  expect(await get(null)).toMatchObject({ status: 401, body: { hata: 'oturumYok' } })
  for (const after of ['1', '%27%20or%201%3D1', 'x'.repeat(36)]) expect((await get(0, `?after=${after}`)).status).toBe(400)
})

test('yalnız kendi biten maçları gelir, aynı anda bitenler sayfa sınırında kaybolmaz ve yinelenmez', async () => {
  const mars = await finished(0, 1, 'B', 1, { type: 'timeout', kind: 'mars' })
  const own: string[] = [mars]
  // Sayfa sınırı, aynı anda biten beş maçın ortasına düşer.
  for (let i = 0; i < HISTORY_PAGE + 4; i++) own.push(await finished(i % 2, 1 - (i % 2), 'A', i >= 2 && i < 7 ? 50 : 10 + i * 5))
  const foreign = await finished(1, 2, 'A', 200)
  const running = await transact(db.app, tx => createMatch(tx, { A: people[0]!.id, B: people[1]!.id }))

  const first = await get(0)
  expect(first).toMatchObject({ status: 200, cache: 'no-store' })
  expect(first.body.matches).toHaveLength(HISTORY_PAGE)
  // Araya yeni maç girse de sıradaki sayfa kaldığı yerden sürer. Toplam yenidir.
  await transact(db.app, async tx => {
    await recordEvents(tx, (await lockMatch(tx, running))!, [opening, { type: 'resign', player: 'B', kind: 'katmerli' }], new Date())
    await tx.update(matches).set({ finishedAt: new Date(start + 300_000) }).where(eq(matches.id, running))
  })
  const second = await get(0, `?after=${first.body.next}`)
  const all = appendPage(first.body, second.body)
  expect(all.matches.map(({ id }) => id).sort()).toEqual([...own].sort())
  expect(new Set(all.matches.map(({ id }) => id)).size).toBe(HISTORY_PAGE + 5)
  const times = all.matches.map(({ finishedAt }) => finishedAt)
  expect(times).toEqual([...times].sort().reverse())
  expect(second.body).toMatchObject({ next: null, played: HISTORY_PAGE + 6 })
  expect(all.matches.at(-1)).toEqual({ id: mars, finishedAt: new Date(start + 1000).toISOString(), seat: 'A', won: true, kind: 'mars', points: 2, reason: 'timeout', rival: { name: names[1], avatar: 'tilki', frame: null, effect: null }, earned: null })

  // Galibiyet sayısı listeden değil kayıttan hesaplanır ve iki oyuncuda birbirini tamamlar.
  const [mine, theirs] = [await get(0), await get(1)]
  expect(mine.body.won).toBe(1 + 1 + own.slice(1).filter((_, i) => i % 2 === 1).length)
  expect(theirs.body).toMatchObject({ played: HISTORY_PAGE + 7, won: HISTORY_PAGE + 6 - mine.body.won })
  expect(mine.body.matches[0]).toMatchObject({ id: running, won: true, kind: 'katmerli', points: 3 })

  // Başkasının maçı sınır olamaz ve varlığı anlaşılmaz.
  for (const after of [foreign, randomUUID()]) expect((await get(0, `?after=${after}`)).body).toMatchObject({ matches: [], next: null })
  expect((await get(2)).body.matches.map(({ id }) => id)).toEqual([foreign])
  for (const { text } of [mine, theirs, second]) {
    expect(text).not.toContain('@')
    for (const { id, email } of people) expect(text.includes(id) || text.includes(email)).toBe(false)
  }
})

test('geçmiş, uygulamanın sınırlı rolüyle okunur ve maçın iki koltuğunda doğru taraf rakiptir', async () => {
  const before = (await readHistory(db.app, people[2]!.id, null)).played
  await finished(2, 0, 'B', 400)
  await finished(0, 2, 'A', 401)
  const after = await readHistory(db.app, people[2]!.id, null)
  expect(after.played).toBe(before + 2)
  expect(after.matches.slice(0, 2).map(({ seat, won, rival }) => [seat, won, rival.name])).toEqual([['B', true, names[0]], ['A', true, names[0]]])
})
