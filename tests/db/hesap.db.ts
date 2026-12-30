import { eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { freeAvatarIds, specialAvatarIds } from '@/avatars'
import * as api from '@/server/account/api'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { account, profiles, rateLimit, session, user, verification } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { silent } from '@/server/live/notify'
import { serve } from '@/server/http'
import type { Mail } from '@/server/mail/letter'
import { testDatabase } from './ortam'

const db = testDatabase()
const password = 'masadaki sedef pul'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
const baseUrl = 'https://sedef.example'
const outbox: Mail[] = []
let services: Services
let mailFails = false
let count = 0

beforeEach(async () => {
  outbox.length = 0
  mailFails = false
  services = {
    database: db.app,
    auth: createAuth({ database: db.app, secret, baseUrl }),
    limiter: createLimiter(db.app, secret), digest: createDigest(secret),
    provider: null, notify: silent, mailer: async mail => { if (mailFails) throw new Error('kapalı'); outbox.push(mail) },
    push: null, later: () => {}, baseUrl,
  }
  await db.app.delete(rateLimit)
})

/** Bağımsız bir tarayıcı: kendi çerezleri ve IP adresi vardır. */
function browser({ language = 'tr-TR', services: own }: { language?: string; services?: Services } = {}) {
  const jar = new Map<string, string>()
  const ip = `10.0.${Math.floor(++count / 250)}.${count % 250}`
  const call = async (handler: (services: Services, request: Request) => Promise<Response>, body?: object, headers: Record<string, string> = {}) => {
    const request = new Request(baseUrl + '/api', {
      method: 'POST',
      headers: {
        origin: baseUrl, 'x-real-ip': ip, 'accept-language': language, cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
        ...(body && { 'content-type': 'application/json' }), ...headers,
      },
      ...(body && { body: JSON.stringify(body) }),
    })
    const response = await serve(() => handler(own ?? services, request))
    const cookies = response.headers.getSetCookie()
    for (const cookie of cookies) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(cookie)!
      if (/max-age=0/i.test(cookie)) jar.delete(name)
      else jar.set(name, value)
    }
    return { status: response.status, body: await response.json() as Record<string, unknown>, cookies, headers: response.headers }
  }
  return {
    jar,
    ask: (eposta: string, headers?: Record<string, string>) => call(api.requestCode, { eposta }, headers),
    enter: (eposta: string, kod: string, extra = {}, headers?: Record<string, string>) => call(api.register, { eposta, kod, sifre: password, ...extra }, headers),
    signIn: (eposta: string, sifre: string, extra = {}, headers?: Record<string, string>) => call(api.signIn, { eposta, sifre, ...extra }, headers),
    save: (ad: string, avatar = 'tilki', dil = 'tr', extra = {}) => call(api.saveProfile, { ad, avatar, dil, ...extra }),
    refresh: () => call(api.refreshSession),
    signOut: () => call(api.signOut),
  }
}

const newEmail = () => `oyuncu${++count}@example.test`
const lastCode = () => /\d{6}/.exec(outbox.at(-1)!.subject)![0]
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')
const users = (email: string) => db.app.select().from(user).where(eq(user.email, email))
const skipWait = () => db.app.delete(rateLimit)

async function member(email = newEmail(), options?: Parameters<typeof browser>[0]) {
  const device = browser(options)
  expect((await device.ask(email)).status).toBe(200)
  expect((await device.enter(email, lastCode())).status).toBe(200)
  await skipWait()
  return { ...device, email, userId: (await users(email))[0]!.id }
}

describe('kayıt', () => {
  test('yeni adres üye olur, dönen adres aynı hesaba girer', async () => {
    const first = await member()
    const again = browser()
    await again.ask(`  ${first.email.toUpperCase()} `)
    expect((await again.enter(first.email, lastCode())).body).toEqual({ tamam: true })
    const found = await users(first.email)
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ id: first.userId, emailVerified: true, name: '', image: null })
    // Kod şifreyi de yenilediği için önceki cihazın oturumu kapanır.
    expect(await db.app.$count(session, eq(session.userId, first.userId))).toBe(1)
    expect((await first.refresh()).status).toBe(401)
  })

  test('çerez HttpOnly, Secure ve SameSite taşır, belirteç ve e-posta yanıtta yoktur', async () => {
    const device = browser()
    const email = newEmail()
    await device.ask(email)
    const { body, cookies, headers } = await device.enter(email, lastCode())
    expect(cookies).toHaveLength(1)
    expect(cookies[0]).toMatch(/^__Secure-sedef\.session_token=/)
    for (const attribute of [/; HttpOnly/i, /; Secure/i, /; SameSite=Lax/i, /; Path=\//i, /; Max-Age=2592000/i]) expect(cookies[0]).toMatch(attribute)
    expect(body).toEqual({ tamam: true })
    expect(headers.get('cache-control')).toBe('no-store')
  })

  test('yanıt kayıtlı ve kayıtsız adreste aynıdır', async () => {
    const known = await member()
    const [a, b] = [await browser().ask(known.email), await browser().ask(newEmail())]
    expect([a.status, a.body]).toEqual([b.status, b.body])
    expect(outbox).toHaveLength(3)
  })

  test('kullanılan kod ikinci kez geçmez', async () => {
    const { email } = await member()
    expect((await browser().enter(email, lastCode())).body).toEqual({ hata: 'kodYanlis' })
  })

  test('süresi dolan kod geçmez', async () => {
    const [device, email] = [browser(), newEmail()]
    await device.ask(email)
    await db.app.update(verification).set({ expiresAt: sql`now() - interval '1 second'` })
    expect((await device.enter(email, lastCode())).body).toEqual({ hata: 'kodSuresi' })
    expect(await users(email)).toEqual([])
  })

  test('kod beş dakika geçerlidir ve düz saklanmaz', async () => {
    const email = newEmail()
    await browser().ask(email)
    const { rows: [stored] } = await db.app.execute<{ all: string; seconds: number }>(sql`select identifier || value as all, extract(epoch from expires_at - created_at)::int as seconds from auth_verifications order by created_at desc limit 1`)
    expect(stored!.seconds).toBeGreaterThanOrEqual(299)
    expect(stored!.seconds).toBeLessThanOrEqual(300)
    expect(stored!.all).not.toContain(lastCode())
    expect(stored!.all).not.toContain(email)
    // Aynı kod başka gizli değerle farklı özet verir, tablo tek başına işe yaramaz.
    const other = browser({ services: { ...services, auth: createAuth({ database: db.app, secret: secret + 'x', baseUrl }) } })
    expect((await other.enter(email, lastCode())).body).toEqual({ hata: 'kodYanlis' })
  })

  test('üç yanlış denemeden sonra doğru kod da geçmez, yeni kod geçer', async () => {
    const [device, email] = [browser(), newEmail()]
    await device.ask(email)
    const code = lastCode()
    for (let attempt = 0; attempt < 3; attempt++) expect((await device.enter(email, wrong(code))).body).toEqual({ hata: 'kodYanlis' })
    expect((await device.enter(email, code)).body).toEqual({ hata: 'kodHakki' })
    await skipWait()
    await device.ask(email)
    expect((await device.enter(email, lastCode())).status).toBe(200)
  })

  test('yeniden gönderilen kod eskisini geçersiz kılar', async () => {
    const [device, email] = [browser(), newEmail()]
    await device.ask(email)
    const old = lastCode()
    await skipWait()
    await device.ask(email)
    if (old !== lastCode()) expect((await device.enter(email, old)).body).toEqual({ hata: 'kodYanlis' })
    expect((await device.enter(email, lastCode())).status).toBe(200)
  })

  test('aynı kodu iki cihaz aynı anda yollarsa tek oturum ve tek hesap açılır', async () => {
    for (let round = 0; round < 5; round++) {
      const email = newEmail()
      await browser().ask(email)
      const results = await Promise.all([1, 2, 3, 4].map(() => browser().enter(email, lastCode())))
      expect(results.map(result => result.status).sort()).toEqual([200, 400, 400, 400])
      const [only, ...rest] = await users(email)
      expect(rest).toEqual([])
      expect(await db.app.$count(session, eq(session.userId, only!.id))).toBe(1)
    }
  })

  test('kod istenirken ve girişte fazladan alan reddedilir, resim ve ad hesaba sızmaz', async () => {
    const [device, email] = [browser(), newEmail()]
    await device.ask(email)
    for (const extra of [{ image: 'https://kotu.test/x.png' }, { name: 'Sedef' }, { emailVerified: 'true' }]) {
      expect((await device.enter(email, lastCode(), extra)).status).toBe(400)
    }
    expect(await users(email)).toEqual([])
  })

  test.each(['', 'ad', 'ad@', 'ad@ev', '@example.test', 'a b@example.test', 'ad@example..test', 'ışıl@example.test', `${'a'.repeat(250)}@example.test`, 'a@example.test,b@example.test', 'a@example.test\nbcc:b@example.test'])('geçersiz adres %j reddedilir', async email => {
    expect((await browser().ask(email)).body).toEqual({ hata: 'epostaGecersiz' })
    expect(outbox).toEqual([])
  })
})

describe('şifreyle giriş', () => {
  const hashOf = async (userId: string) => (await db.app.select().from(account).where(eq(account.userId, userId)))

  test('kayıttan sonra kod istemeden girilir, şifre düz saklanmaz', async () => {
    const first = await member()
    const again = browser()
    expect((await again.signIn(`  ${first.email.toUpperCase()} `, password)).body).toEqual({ tamam: true })
    expect((await again.save('Şifreli')).status).toBe(200)
    expect(outbox).toHaveLength(1)
    const [stored, ...rest] = await hashOf(first.userId)
    expect(rest).toEqual([])
    expect(stored).toMatchObject({ providerId: 'credential', accountId: first.userId })
    expect(stored!.password).not.toContain(password)
  })

  test('çerez kayıttakiyle aynı korumayı taşır, belirteç yanıtta yoktur', async () => {
    const { email } = await member()
    const { body, cookies, headers } = await browser().signIn(email, password)
    expect(body).toEqual({ tamam: true })
    expect(cookies).toHaveLength(1)
    for (const attribute of [/^__Secure-sedef\.session_token=/, /; HttpOnly/i, /; Secure/i, /; SameSite=Lax/i, /; Max-Age=2592000/i]) expect(cookies[0]).toMatch(attribute)
    expect(headers.get('cache-control')).toBe('no-store')
  })

  test('yanlış şifre, kayıtsız adres ve şifresiz üye aynı yanıtı alır', async () => {
    const [known, old] = [await member(), await member()]
    await db.app.delete(account).where(eq(account.userId, old.userId))
    const results = [await browser().signIn(known.email, 'baska bir sifre'), await browser().signIn(newEmail(), password), await browser().signIn(old.email, password)]
    for (const { status, body, cookies } of results) expect([status, body, cookies]).toEqual([400, { hata: 'girisYanlis' }, []])
  })

  test('şifreden önce üye olan oyuncu kodla şifre belirler, hesabı aynı kalır', async () => {
    const old = await member()
    await db.app.delete(account).where(eq(account.userId, old.userId))
    const device = browser()
    await device.ask(old.email)
    expect((await device.enter(old.email, lastCode(), { sifre: 'yeni şifre 42' })).status).toBe(200)
    expect((await browser().signIn(old.email, 'yeni şifre 42')).status).toBe(200)
    expect(await users(old.email)).toHaveLength(1)
  })

  test('yenilenen şifre eskisini ve öteki cihazların oturumunu geçersiz kılar', async () => {
    const thief = await member()
    const owner = browser()
    await owner.ask(thief.email)
    expect((await owner.enter(thief.email, lastCode(), { sifre: 'yepyeni şifre' })).status).toBe(200)
    expect((await thief.refresh()).status).toBe(401)
    expect((await owner.refresh()).status).toBe(200)
    expect((await browser().signIn(thief.email, password)).body).toEqual({ hata: 'girisYanlis' })
    expect((await browser().signIn(thief.email, 'yepyeni şifre')).status).toBe(200)
    expect(await hashOf(thief.userId)).toHaveLength(1)
  })

  test('kısa ve uzun şifre reddedilir ve kodu harcamaz', async () => {
    const [device, email] = [browser(), newEmail()]
    await device.ask(email)
    for (const [sifre, hata] of [['', 'sifreKisa'], ['yedi yed'.slice(0, 7), 'sifreKisa'], ['   a    ', 'sifreKisa'], ['x'.repeat(129), 'sifreUzun']]) {
      expect((await device.enter(email, lastCode(), { sifre })).body).toEqual({ hata })
    }
    expect(await users(email)).toEqual([])
    expect((await device.enter(email, lastCode(), { sifre: 'x'.repeat(128) })).status).toBe(200)
  })

  test('yanlış kod şifreyi değiştirmez', async () => {
    const { email } = await member()
    await browser().ask(email)
    expect((await browser().enter(email, wrong(lastCode()), { sifre: 'saldırgan şifresi' })).body).toEqual({ hata: 'kodYanlis' })
    expect((await browser().signIn(email, 'saldırgan şifresi')).body).toEqual({ hata: 'girisYanlis' })
    expect((await browser().signIn(email, password)).status).toBe(200)
  })

  test('adres başına deneme sınırlıdır, doğru şifre sayacı sıfırlar, kodla yenilemek kilidi açar', async () => {
    const { email } = await member()
    const guess = () => browser().signIn(email, 'tahmin tahmin')
    for (let attempt = 0; attempt < 9; attempt++) expect((await guess()).status).toBe(400)
    expect((await browser().signIn(email, password)).status).toBe(200)
    for (let attempt = 0; attempt < 10; attempt++) expect((await guess()).status).toBe(400)
    expect((await browser().signIn(email, password)).status).toBe(429)
    const device = browser()
    await device.ask(email)
    expect((await device.enter(email, lastCode())).status).toBe(200)
    expect((await browser().signIn(email, password)).status).toBe(200)
  })
})

describe('sınırlar', () => {
  test('aynı adrese 60 saniyede bir kod gider, sınır cihaza değil adrese bağlıdır', async () => {
    const email = newEmail()
    await browser().ask(email)
    const { status, body, headers } = await browser().ask(` ${email.toUpperCase()}`)
    expect([status, body.hata]).toEqual([429, 'cokIstek'])
    expect(Number(headers.get('retry-after'))).toBe(body.saniye)
    expect(body.saniye).toBeGreaterThan(50)
    expect(body.saniye).toBeLessThanOrEqual(60)
    await db.app.update(rateLimit).set({ lastRequest: sql`${rateLimit.lastRequest} - 60000` })
    expect((await browser().ask(email)).status).toBe(200)
    expect(outbox).toHaveLength(2)
  })

  test('eşzamanlı kod isteklerinden yalnız biri e-posta üretir', async () => {
    const email = newEmail()
    const results = await Promise.all(Array.from({ length: 6 }, () => browser().ask(email)))
    expect(results.filter(result => result.status === 200)).toHaveLength(1)
    expect(outbox).toHaveLength(1)
  })

  test('tek IP farklı adreslerle sınırsız kod isteyemez', async () => {
    const device = browser()
    for (let index = 0; index < 20; index++) expect((await device.ask(newEmail())).status).toBe(200)
    expect((await device.ask(newEmail())).status).toBe(429)
    expect((await browser().ask(newEmail())).status).toBe(200)
  })

  test('giriş denemeleri IP başına sınırlıdır', async () => {
    const device = browser()
    const results = await Promise.all(Array.from({ length: 35 }, (_, index) => index % 2 ? device.enter('yok@example.test', '000000') : device.signIn(`yok${index}@example.test`, password)))
    expect(results.map(result => result.status).sort()).toEqual([...Array(30).fill(400), ...Array(5).fill(429)])
  })

  test('sayaçta adres ve IP okunmaz, eski satırlar silinir', async () => {
    const email = newEmail()
    await db.app.insert(rateLimit).values({ id: 'eski', key: 'eski', count: 1, lastRequest: 1 })
    await browser().ask(email)
    const keys = (await db.app.select().from(rateLimit)).map(row => row.key)
    expect(keys).toHaveLength(3)
    expect(keys.join()).not.toMatch(/@|10\.0\.|eski/)
  })
})

describe('gönderim ve origin', () => {
  test('posta gitmezse hata döner ve oyuncu beklemeden yeniden isteyebilir', async () => {
    const [device, email] = [browser(), newEmail()]
    mailFails = true
    expect(await device.ask(email)).toMatchObject({ status: 502, body: { hata: 'postaGitmedi' } })
    mailFails = false
    expect((await device.ask(email)).status).toBe(200)
  })

  test('gönderici yoksa giriş kapalıdır, kod üretilmez ve loga yazılmaz', async () => {
    const logs = ['log', 'info', 'warn', 'error'].map(name => vi.spyOn(console, name as 'log'))
    const before = await db.app.$count(verification)
    expect(await browser({ services: { ...services, mailer: null } }).ask(newEmail())).toMatchObject({ status: 503, body: { hata: 'girisKapali' } })
    expect(await db.app.$count(verification)).toBe(before)
    for (const log of logs) expect(log).not.toHaveBeenCalled()
  })

  test('başka kökten gelen istek hiçbir uçtan geçmez', async () => {
    const device = await member()
    const foreign = { origin: 'https://kotu.test' }
    expect((await device.ask(newEmail(), foreign)).status).toBe(403)
    expect((await device.enter(device.email, '123456', {}, foreign)).status).toBe(403)
    expect((await device.signIn(device.email, password, {}, foreign)).status).toBe(403)
    for (const handler of [api.saveProfile, api.refreshSession, api.signOut]) {
      for (const origin of [foreign, {}]) {
        const request = new Request(baseUrl + '/api', { method: 'POST', headers: { ...origin, cookie: [...device.jar].map(pair => pair.join('=')).join('; ') } })
        expect((await serve(() => handler(services, request))).status).toBe(403)
      }
    }
    expect((await device.refresh()).status).toBe(200)
  })

  test('e-posta seçili dilde, seçim yoksa tarayıcı dilinde gider', async () => {
    await browser({ language: 'ru-RU,ru;q=0.9' }).ask(newEmail())
    expect(outbox.at(-1)!.subject).toContain('код подтверждения')
    const device = browser({ language: 'ru-RU' })
    device.jar.set('sedef-dil', 'tr')
    await device.ask(newEmail())
    expect(outbox.at(-1)!.subject).toContain('onay kodun')
  })

  test('kayıtlı adrese e-posta hesabın diliyle gider, yanıt farkı ele vermez', async () => {
    const owner = await member()
    expect((await owner.save('Rus Oyuncu', 'tilki', 'ru')).status).toBe(200)
    const known = await browser({ language: 'tr-TR' }).ask(owner.email)
    expect(outbox.at(-1)).toMatchObject({ to: owner.email, subject: expect.stringContaining('код подтверждения') })
    const unknown = await browser({ language: 'tr-TR' }).ask(newEmail())
    expect(outbox.at(-1)!.subject).toContain('onay kodun')
    expect([known.status, known.body]).toEqual([unknown.status, unknown.body])
  })
})

describe('oturum', () => {
  test('çıkış oturumu sunucuda da siler, çalınmış çerez geçmez', async () => {
    const device = await member()
    const stolen = new Map(device.jar)
    expect((await device.signOut()).status).toBe(200)
    expect(device.jar.size).toBe(0)
    expect((await device.save('Kaptan')).body).toEqual({ hata: 'oturumYok' })
    stolen.forEach((value, name) => device.jar.set(name, value))
    expect((await device.refresh()).status).toBe(401)
    expect(await db.app.$count(session, eq(session.userId, device.userId))).toBe(0)
  })

  test('bir günü geçen oturum uzar ve çerez yenilenir, tazesi yazılmaz', async () => {
    const device = await member()
    expect((await device.refresh()).cookies).toEqual([])
    await db.app.update(session).set({ expiresAt: sql`now() + interval '10 days'` }).where(eq(session.userId, device.userId))
    expect((await device.refresh()).cookies[0]).toMatch(/Max-Age=2592000/i)
    const [row] = await db.app.select().from(session).where(eq(session.userId, device.userId))
    expect(row!.expiresAt.getTime() - Date.now()).toBeGreaterThan(29 * 86_400_000)
  })

  test('süresi dolan ve imzası bozulan oturum geçmez', async () => {
    const device = await member()
    const [name, value] = [...device.jar][0]!
    device.jar.set(name, value.replace(/^./, first => (first === 'a' ? 'b' : 'a')))
    expect((await device.save('Kaptan')).status).toBe(401)
    device.jar.set(name, value)
    await db.app.update(session).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(session.userId, device.userId))
    expect((await device.save('Kaptan')).status).toBe(401)
  })
})

describe('profil', () => {
  test('art arda kayıt sınırlıdır', async () => {
    const device = await member()
    const results = await Promise.all(Array.from({ length: 22 }, () => device.save('Aceleci')))
    expect(results.map(result => result.status).sort()).toEqual([...Array(20).fill(200), 429, 429])
  })

  const saved = async (userId: string) => (await db.app.select().from(profiles).where(eq(profiles.userId, userId)))[0]

  test('ilk kayıt ve düzenleme aynı satıra yazar, görünen ad korunur', async () => {
    const device = await member()
    await expect(api.requirePlayer(services, cookiesOf(device))).rejects.toMatchObject({ status: 403, key: 'profilEksik' })
    expect((await device.save('  Işıl   Щукина ', 'leylek', 'ru')).body).toEqual({ tamam: true })
    expect(await saved(device.userId)).toMatchObject({ displayName: 'Işıl Щукина', avatarId: 'leylek', locale: 'ru' })
    expect(await device.save('IŞIL щукина', 'fok')).toMatchObject({ status: 200 })
    expect(await saved(device.userId)).toMatchObject({ displayName: 'IŞIL щукина', avatarId: 'fok', locale: 'tr' })
    expect(await api.requirePlayer(services, cookiesOf(device))).toEqual({ userId: device.userId, profile: { name: 'IŞIL щукина', avatar: 'fok', frame: null, effect: null, checkers: null, dice: null, board: null, locale: 'tr' } })
  })

  test('aynı veya benzer adı aynı anda isteyenlerden yalnız biri alır', async () => {
    const contenders = [await member(), await member(), await member(), await member()]
    const names = ['Yarışçı', 'yariscı', 'YARIŞÇI', 'Yarış_çı']
    const results = await Promise.all(contenders.map((device, index) => device.save(names[index]!)))
    expect(results.map(result => result.status).sort()).toEqual([200, 409, 409, 409])
    expect(results.filter(result => result.status === 409).map(result => result.body)).toEqual(Array(3).fill({ hata: 'adAlinmis' }))
  })

  test('yalnız katalogdaki avatar geçer', async () => {
    const device = await member()
    for (const avatar of ['', 'Tilki', 'yok', 'https://kotu.test/a.png', 'data:image/png;base64,iVBORw0KGgo=', '../tilki', '/avatars/tilki.svg', 'constructor']) {
      expect((await device.save('Avatarcı', avatar)).body).toEqual({ hata: 'avatarSec' })
    }
    for (const extra of [{ image: 'https://kotu.test/a.png' }, { dosya: 'x' }, { userId: 'baskasi' }, { ad_anahtar: 'x' }]) {
      expect((await device.save('Avatarcı', 'tilki', 'tr', extra)).status).toBe(400)
    }
    expect(await saved(device.userId)).toBeUndefined()
    await skipWait()
    for (const avatar of freeAvatarIds) expect((await device.save('Avatarcı', avatar)).status).toBe(200)
    // Altınla alınan avatar katalogdadır ama satın almadan seçilemez.
    expect(await device.save('Avatarcı', specialAvatarIds[0])).toMatchObject({ status: 403, body: { hata: 'urunSeninDegil' } })
  })

  test('kural dışı ad ve dil sunucuda da reddedilir', async () => {
    const device = await member()
    expect((await device.save('Al')).body).toEqual({ hata: 'adKisa' })
    expect((await device.save('Ali\u202e')).body).toEqual({ hata: 'adKarakter' })
    expect((await device.save('Sedef')).body).toEqual({ hata: 'adAlinmis' })
    expect((await device.save('Alican', 'tilki', 'en')).status).toBe(400)
  })

  test('cihazda seçilen dil yenilemede profile yazılır', async () => {
    const device = await member()
    await device.save('Dilbaz', 'usta', 'tr')
    device.jar.set('sedef-dil', 'ru')
    await device.refresh()
    expect((await saved(device.userId))!.locale).toBe('ru')
  })
})

const cookiesOf = ({ jar }: { jar: Map<string, string> }) => new Headers({ cookie: [...jar].map(pair => pair.join('=')).join('; ') })
