import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { brand } from '@/brand'
import { readAccountEnv } from '@/server/env'
import { clientIp, readFields, RequestError, requireSameOrigin } from '@/server/http'
import { friendRequestMail } from '@/server/mail/friend-request'
import { logoCid } from '@/server/mail/letter'
import { loginCodeMail } from '@/server/mail/login-code'
import { readLogo } from '@/server/mail/logo'
import { capturedMail, createMailer, gmailMailer } from '@/server/mail/mailer'
import { fakeGmail, type SentMail } from '../sahte-gmail.ts'

const secret = 's'.repeat(32)
const production = { NODE_ENV: 'production', BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: 'https://sedef.example' }

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('giriş e-postası', () => {
  test('Türkçe ve Rusça konu, süre ve uyarı taşır', () => {
    const tr = loginCodeMail('a@example.test', '012345', 'tr')
    const ru = loginCodeMail('a@example.test', '012345', 'ru')
    expect(tr.subject).toBe('012345 · Tavla onay kodun')
    expect(ru.subject).toBe('012345 — код подтверждения Tavla')
    expect(tr.html).toContain('<html lang="tr">')
    expect(ru.html).toContain('<html lang="ru">')
    expect(tr.text).toContain('Kod 5 dakika geçerli')
    expect(ru.text).toContain('Код действует 5 минут ')
    for (const mail of [tr, ru]) {
      for (const body of [mail.html, mail.text]) expect(body).toContain('012345')
      // Tek görsel iletinin içindedir. Uzak adres, betik ve doldurulmamış yer tutucu yoktur.
      expect(mail.html).not.toMatch(/https?:|url\(|<a |<script|\{\w+\}|undefined/)
      expect(mail.html.match(/ src="[^"]*"/g)).toEqual([` src="cid:${logoCid}"`])
      // Gmail 102 KB'tan uzun gövdeyi keser.
      expect(Buffer.byteLength(mail.html)).toBeLessThan(20_000)
      expect(mail.html).toContain(brand.name)
    }
    expect(tr.html).not.toMatch(/[а-яё]/i)
    expect(ru.html).not.toMatch(/[çğıöşü]/i)
  })

  test('arkadaşlık isteği alıcının dilindedir, adı kaçışlı taşır ve bağlantı içermez', () => {
    const tr = friendRequestMail('a@example.test', 'Deniz', 'tr')
    const ru = friendRequestMail('a@example.test', 'Deniz', 'ru')
    expect([tr.subject, ru.subject]).toEqual(['Deniz sana arkadaşlık isteği gönderdi', 'Заявка в друзья от Deniz'])
    expect(tr.text).toContain('Arkadaşlarım')
    expect(ru.text).toContain('«Друзья»')
    for (const mail of [tr, ru]) {
      for (const body of [mail.html, mail.text]) expect(body).toContain('Deniz')
      expect(mail.html).not.toMatch(/https?:|url\(|<a |<script|\{\w+\}|undefined/)
      expect(mail.html.match(/ src="[^"]*"/g)).toEqual([` src="cid:${logoCid}"`])
      expect(Buffer.byteLength(mail.html)).toBeLessThan(20_000)
    }
    expect(tr.html).not.toMatch(/[а-яё]/i)
    expect(ru.html).not.toMatch(/[çğıöşü]/i)
    // Ad kuralı bu harfleri zaten geçirmez, kaçış ikinci engeldir.
    expect(friendRequestMail('a@example.test', '<img src=x>', 'tr').html).not.toContain('<img src=x>')
  })

  test('logo hareketlidir, sonlu döner ve postayı şişirmez', async () => {
    const logo = (await readLogo())!
    const { format, pages, loop, width } = await sharp(logo, { animated: true }).metadata()
    expect({ format, loop, width }).toEqual({ format: 'gif', loop: 12, width: 800 })
    expect(pages).toBeGreaterThan(40)
    expect(logo.length).toBeLessThan(1_300_000)
  })
})

describe('Gmail', async () => {
  const mail = loginCodeMail('oyuncu@example.test', '654321', 'ru')
  const send = gmailMailer({ user: 'sedef@example.test', appPassword: 'abcdefghijklmnop' })
  const received: SentMail[] = []
  const commands: string[] = []
  let answers: Record<string, string[]> = {}
  await fakeGmail(mail => received.push(mail), command => { commands.push(command); return answers[command]?.shift() })
  const sent = () => commands.filter(command => command === 'AUTH').length
  beforeEach(() => { received.length = commands.length = 0; answers = {} })

  test('hesapla girer, konu ile gövdeyi bozmadan tek e-posta gönderir', async () => {
    await send(mail)
    expect(received).toHaveLength(1)
    const [{ login, headers, text, html, images, ...rest }] = received as [SentMail]
    expect(rest).toMatchObject({ to: mail.to, subject: mail.subject })
    expect(login).toBe('sedef@example.test:abcdefghijklmnop')
    expect(headers).toMatch(/^From: Tavla <sedef@example\.test>$/m)
    expect(headers).toMatch(/^Auto-Submitted: auto-generated$/m)
    expect(text.replace(/\r\n/g, '\n').trim()).toBe(mail.text)
    expect(html.replace(/\r\n/g, '\n').trim()).toBe(mail.html)
    expect(images).toEqual([{ id: logoCid, type: 'image/gif', size: (await readLogo())!.length }])
  })

  test('geçici hatada bir kez daha dener, kalıcı rette ve yanlış şifrede denemez, sır yazmaz', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    answers = { MAIL: ['421 4.7.0 Try again later'] }
    await send(mail)
    expect([sent(), received.length]).toEqual([2, 1])

    answers = { RCPT: ['550 5.4.5 Daily quota oyuncu@example.test'] }
    await expect(send(mail)).rejects.toThrow('E-posta gönderilemedi')
    expect(sent()).toBe(3)

    answers = { AUTH: ['535 5.7.8 Username and Password not accepted'] }
    await expect(send(mail)).rejects.toThrow('E-posta gönderilemedi')
    expect(sent()).toBe(4)

    answers = { MAIL: ['421 4.7.0 Try again later', '421 4.7.0 Try again later'] }
    await expect(send(mail)).rejects.toThrow('E-posta gönderilemedi')
    expect(sent()).toBe(6)
    expect(log.mock.calls).toEqual([['E-posta gönderilemedi ·', '550'], ['E-posta gönderilemedi ·', '535'], ['E-posta gönderilemedi ·', '421']])
  })

  test('logo okunamazsa kod yine gider', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.resetModules()
    vi.spyOn(process, 'cwd').mockReturnValue('/olmayan-klasor')
    const fresh = await import('@/server/mail/mailer')
    await fresh.gmailMailer({ user: 'sedef@example.test', appPassword: 'abcdefghijklmnop' })(mail)
    expect(received).toMatchObject([{ subject: mail.subject, images: [] }])
    expect(log.mock.calls).toEqual([['E-posta logosu okunamadı']])
  })

  test('üretimde Gmail ayarı yoksa gönderici yoktur, posta kutusu yalnız geliştirmede dolar', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(createMailer(readAccountEnv(production))).toBeNull()
    vi.stubEnv('NODE_ENV', 'development')
    await createMailer(readAccountEnv({ NODE_ENV: 'development', BETTER_AUTH_SECRET: secret }))!(mail)
    expect(capturedMail()[0]?.mail).toEqual(mail)
  })
})

describe('hesap ayarları', () => {
  test('eksik ve güvensiz değerler reddedilir, mesaj değeri taşımaz', () => {
    expect(readAccountEnv(production)).toEqual({ secret, baseUrl: 'https://sedef.example', gmail: null })
    const gmail = { GMAIL_USER: 'sedef@example.test', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' }
    expect(readAccountEnv({ ...production, ...gmail }).gmail).toEqual({ user: 'sedef@example.test', appPassword: 'abcdefghijklmnop' })
    const fails = (change: Record<string, string | undefined>, key: string) => expect(() => readAccountEnv({ ...production, ...change })).toThrow(new RegExp(`^${key} · `))
    fails({ BETTER_AUTH_SECRET: '' }, 'BETTER_AUTH_SECRET')
    fails({ BETTER_AUTH_SECRET: 'kısa' }, 'BETTER_AUTH_SECRET')
    fails({ BETTER_AUTH_URL: undefined }, 'BETTER_AUTH_URL')
    fails({ BETTER_AUTH_URL: 'http://sedef.example' }, 'BETTER_AUTH_URL')
    fails({ BETTER_AUTH_URL: 'https://sedef.example/yol' }, 'BETTER_AUTH_URL')
    fails({ ...gmail, GMAIL_USER: '' }, 'GMAIL_USER')
    fails({ ...gmail, GMAIL_USER: 'Sedef <sedef@example.test>' }, 'GMAIL_USER')
    fails({ ...gmail, GMAIL_APP_PASSWORD: undefined }, 'GMAIL_APP_PASSWORD')
    fails({ ...gmail, GMAIL_APP_PASSWORD: 'HesapParolam1!' }, 'GMAIL_APP_PASSWORD')
  })
})

describe('istek denetimi', () => {
  const request = (init: RequestInit = {}) => new Request('https://sedef.example/api/x', { method: 'POST', ...init })
  const json = (body: unknown, headers = {}) => request({ body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } })

  test('yalnız kendi kökü geçer, yerel ağ istisnası üretimde yoktur', () => {
    const check = (origin: string | null, host = 'sedef.example') => () => requireSameOrigin(request({ headers: { host, ...(origin && { origin }) } }), 'https://sedef.example')
    expect(check('https://sedef.example')).not.toThrow()
    for (const origin of [null, 'null', 'http://sedef.example', 'https://sedef.example.kotu.test', 'https://kotu.test']) expect(check(origin)).toThrow(RequestError)
    expect(check('http://192.168.1.5:3000', '192.168.1.5:3000')).toThrow(RequestError)
    vi.stubEnv('NODE_ENV', 'development')
    expect(check('http://192.168.1.5:3000', '192.168.1.5:3000')).not.toThrow()
    expect(check('https://kotu.test', '192.168.1.5:3000')).toThrow(RequestError)
  })

  test('gövde tam istenen metin alanlarını taşır', async () => {
    expect(await readFields(json({ ad: 'Ali' }), ['ad'])).toEqual({ ad: 'Ali' })
    for (const body of [{}, { ad: 1 }, { ad: 'Ali', resim: 'x' }, { resim: 'x' }, [], 'null', '{', { ad: null }]) {
      await expect(readFields(json(body), ['ad'])).rejects.toMatchObject({ status: 400 })
    }
    await expect(readFields(json({ ad: 'x'.repeat(3000) }), ['ad'])).rejects.toMatchObject({ status: 413 })
    await expect(readFields(request({ body: 'ad=Ali', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), ['ad'])).rejects.toMatchObject({ status: 415 })
  })

  test('IP güvenilen başlıktan gelir, IPv6 ağa indirilir', () => {
    const ip = (headers: Record<string, string>) => clientIp(new Headers(headers))
    expect(ip({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' })).toBe('1.2.3.4')
    expect(ip({ 'x-forwarded-for': 'sahte, 5.6.7.8' })).toBe('5.6.7.8')
    expect(ip({ 'x-real-ip': '2001:db8:1:2:aaaa::1' })).toBe(ip({ 'x-real-ip': '2001:db8:1:2:bbbb:1:2:3' }))
    expect(ip({ 'x-real-ip': '2001:db8::1' })).toBe('2001:db8:0:0')
    expect(ip({})).toBe('bilinmiyor')
  })
})
