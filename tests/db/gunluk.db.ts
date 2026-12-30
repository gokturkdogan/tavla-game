import { and, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { dailyGifts, dailyPools, dayBefore, dayOf, poolGold, type Opened, type Pool } from '@/daily'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { postDaily } from '@/server/daily/api'
import { openChest, readDaily } from '@/server/daily/store'
import { dailyClaims, ownedItems, wallets } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { serve } from '@/server/http'
import { readOwned, readWallet, takeItem } from '@/server/shop/store'
import { itemPrices } from '@/shop'
import { rejection, testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
const DAY = 86_400_000
const start = new Date('2026-12-30T09:00:00Z')
const at = (day: number) => new Date(start.getTime() + day * DAY)
let services: Services
let count = 0
let userId: string, cookie: string

beforeEach(async () => {
  services = {
    database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret),
    mailer: null, provider: null, notify: () => {}, push: null, later: () => {}, baseUrl,
  }
  const email = `gunluk${++count}@example.test`
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  userId = response.user.id
  cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  await writeProfile(db.app, userId, { ad: 'Seri ' + 'abcdefghjklmnpr'[count], avatar: 'tilki', dil: 'tr' })
})

async function post({ origin = baseUrl, signedIn = true } = {}) {
  const request = new Request(baseUrl + '/api/gunluk', { method: 'POST', headers: { origin, ...(signedIn && { cookie }) } })
  const response = await serve(() => postDaily(services, request))
  return { status: response.status, cache: response.headers.get('cache-control'), body: await response.json() as Opened & { hata?: string } }
}
const gold = async () => (await readWallet(db.app, userId)).gold
const own = (pool: Pool) => db.app.insert(ownedItems).values(dailyPools[pool].map(itemId => ({ userId, itemId, price: itemPrices[itemId] }))).onConflictDoNothing()

describe('günlük sandık', () => {
  test('ilk açılış cüzdanı doğurur, aynı gün ikinci istek aynı hediyeyi döndürür', async () => {
    expect(await readDaily(db.app, userId)).toEqual({ day: dayOf(new Date()), streak: 0, gift: null })
    const first = await post()
    expect(first).toMatchObject({ status: 200, body: { daily: { streak: 1, gift: { gold: dailyGifts[0]!.gold, item: null } }, gold: dailyGifts[0]!.gold } })
    expect(first.cache).toContain('no-store')
    expect((await post()).body).toEqual(first.body)
    expect(await readDaily(db.app, userId)).toEqual(first.body.daily)
    expect(await gold()).toBe(dailyGifts[0]!.gold)
  })

  test('eşzamanlı istekler tek hediye verir', async () => {
    // Üçüncü gün ürün de çıkar: yarışta ikinci bir ürün hesaba kaçmaz.
    for (const day of [0, 1]) await openChest(db.app, userId, at(day))
    const before = await gold()
    const all = await Promise.all(Array.from({ length: 5 }, () => openChest(db.app, userId, at(2))))
    expect(new Set(all.map(result => JSON.stringify(result))).size).toBe(1)
    expect(await readOwned(db.app, userId)).toEqual([all[0]!.daily.gift!.item])
    expect(await gold()).toBe(before + dailyGifts[2]!.gold)
    expect(await db.app.$count(dailyClaims, eq(dailyClaims.userId, userId))).toBe(3)
  })

  test('yedi günün her biri kendi hediyesini verir, sekizinci gün baştan başlar', async () => {
    let total = 0
    for (let day = 0; day < 8; day++) {
      const { daily, gold: left } = await openChest(db.app, userId, at(day))
      const { gold: expected, pool } = dailyGifts[day % 7]!
      expect(daily).toMatchObject({ streak: day + 1, gift: { gold: expected } })
      if (pool) expect(dailyPools[pool]).toContain(daily.gift!.item)
      else expect(daily.gift!.item).toBeNull()
      expect(left).toBe(total += expected)
    }
    expect(await readOwned(db.app, userId)).toHaveLength(3)
  })

  test('kaçırılan gün seriyi baştan başlatır', async () => {
    for (const day of [0, 1]) await openChest(db.app, userId, at(day))
    expect(await readDaily(db.app, userId, at(2))).toMatchObject({ streak: 2, gift: null })
    expect(await readDaily(db.app, userId, at(3))).toMatchObject({ streak: 0, gift: null })
    expect((await openChest(db.app, userId, at(3))).daily).toMatchObject({ streak: 1, gift: { gold: dailyGifts[0]!.gold } })
  })

  test('havuzdaki her ürün oyuncununsa yerine altın gelir', async () => {
    await own('sus')
    for (const day of [0, 1]) await openChest(db.app, userId, at(day))
    expect((await openChest(db.app, userId, at(2))).daily.gift).toEqual({ gold: dailyGifts[2]!.gold + poolGold.sus, item: null })
  })

  test('aynı anda satın alınan ürün ikinci kez verilmez, iki işlem de kilitlenmez', async () => {
    const [last, ...rest] = dailyPools.sus
    await db.app.insert(ownedItems).values(rest.map(itemId => ({ userId, itemId, price: itemPrices[itemId] })))
    await db.app.insert(wallets).values({ userId, gold: 1000 })
    for (const day of [0, 1]) await openChest(db.app, userId, at(day))
    const before = await gold()
    const [opened] = await Promise.all([openChest(db.app, userId, at(2)), takeItem(db.app, userId, last!)])
    const { gold: given, item } = opened.daily.gift!
    expect([dailyGifts[2]!.gold, dailyGifts[2]!.gold + poolGold.sus]).toContain(given)
    // Ya sandıktan çıktı ve satın alma ücretsiz takmaya döndü ya da satın alındı ve sandık altın verdi.
    expect(await gold()).toBe(before + given - (item ? 0 : itemPrices[last!]))
    expect(await db.app.$count(ownedItems, and(eq(ownedItems.userId, userId), eq(ownedItems.itemId, last!)))).toBe(1)
  })

  test('oturumsuz istek ve yabancı kök reddedilir', async () => {
    expect((await post({ signedIn: false })).status).toBe(401)
    expect((await post({ origin: 'https://baska.example' })).status).toBe(403)
    expect(await db.app.$count(dailyClaims, eq(dailyClaims.userId, userId))).toBe(0)
  })

  test('veritabanı ikinci satırı ve oyuncunun olmayan ürünü kabul etmez', async () => {
    const day = dayOf(start)
    const put = (row: Partial<typeof dailyClaims.$inferInsert>) => db.app.insert(dailyClaims).values({ userId, day, streak: 1, gold: 20, ...row })
    await put({})
    expect(await rejection(put({}))).toBe('23505 daily_claims_user_id_day_pk')
    expect(await rejection(put({ day: dayBefore(day), itemId: 'ejder' }))).toBe('23503 daily_claims_item_fkey')
    expect(await rejection(put({ day: dayBefore(day), streak: 0 }))).toBe('23514 daily_claims_streak_check')
  })
})
