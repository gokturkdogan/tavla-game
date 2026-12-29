import { spawn } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join as pathJoin } from 'node:path'
import { expect, test } from '@playwright/test'
import { liveSources } from '@/security'
import { watchPolicy } from '../e2e/yardimci'
import { newPair, playTurn, readMatch, resign, seatAt, table } from './masa'
import { fakeAbly } from './sahte-ably'
import { join, newEmail, newName } from './yardimci'

test.describe.configure({ timeout: 120_000 })
test.use({ locale: 'tr-TR' })

const opening = [{ type: 'opening', dice: { A: 6, B: 1 } }] as const

for (const { mode, live } of [{ mode: 'temel mod', live: false }, { mode: 'sağlayıcılı mod', live: true }]) {
  test(`${mode}: girişten sonuca kadar güvenlik kuralı hiçbir şeyi engellemez`, async ({ page: ali, browser, baseURL }) => {
    const root = live ? baseURL!.replace(/\d+$/, port => String(Number(port) + 1)) : baseURL!
    const context = await browser.newContext({ locale: 'ru-RU', baseURL: root, serviceWorkers: live ? 'block' : 'allow' })
    const own = live ? await browser.newContext({ locale: 'tr-TR', baseURL: root, serviceWorkers: 'block' }) : ali.context()
    const first = live ? await own.newPage() : ali
    const vera = await context.newPage()
    const blocked = await Promise.all([watchPolicy(first), watchPolicy(vera)])
    if (live) await Promise.all([fakeAbly(first), fakeAbly(vera)])

    const people = await newPair(first, vera)
    const id = await seatAt([first, vera], people, opening)
    const connect = /connect-src ([^;]+)/.exec((await first.request.get('/')).headers()['content-security-policy']!)![1]!.split(' ')
    expect(connect).toEqual(["'self'", ...(live ? liveSources : [])])

    // Rakibin e-postası ve kimliği ne sayfada ne yanıtta bulunur.
    const [html, view] = [await (await first.request.get(`/mac/${id}`)).text(), JSON.stringify(await readMatch(first, id))]
    for (const text of [html, view]) for (const { id: userId, email } of people) {
      expect(text).not.toContain(userId)
      expect(text).not.toContain(email)
    }

    await playTurn(first, table.tr)
    await expect(vera.getByRole('button', { name: table.ru.roll })).toBeEnabled({ timeout: 15_000 })
    await resign(vera, id)
    await expect(first.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 20_000 })
    expect(blocked.flat()).toEqual([])
    await context.close()
  })
}

test.describe('bir kez yeter', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Sunucunun davranışı, tarayıcıya bağlı değil.')

  test('çalışan sunucunun sır değerleri istemci dosyalarında ve sayfalarda yoktur', async ({ request }) => {
    const { DATABASE_URL, BETTER_AUTH_SECRET, GMAIL_APP_PASSWORD = 'abcd efgh ijkl mnop' } = process.env
    const secrets = [DATABASE_URL!, new URL(DATABASE_URL!).password, BETTER_AUTH_SECRET!, GMAIL_APP_PASSWORD || 'abcd efgh ijkl mnop']
    expect(secrets.every(value => value.length > 15)).toBe(true)
    const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
      const path = pathJoin(dir, name)
      return statSync(path).isDirectory() ? files(path) : [path]
    })
    const texts = files('.next/static').map(path => ({ where: path, text: readFileSync(path, 'latin1') }))
    for (const path of ['/', '/davet', '/sw.js', '/cevrimdisi', '/api/lobby', '/api/matches']) texts.push({ where: path, text: await (await request.get(path)).text() })
    expect(texts.filter(({ text }) => secrets.some(value => text.includes(value))).map(({ where }) => where)).toEqual([])
  })

  test('veritabanı yokken oyuncu açıklama görür, log yalnız hata kodunu taşır', async ({ page }) => {
    const email = newEmail()
    await join(page, email, newName('Ali '))
    const token = (await page.context().cookies()).find(cookie => cookie.name === 'sedef.session_token')!.value
    const port = 3190
    const url = `http://localhost:${port}`
    const server = spawn('next', ['start', '-p', String(port)], {
      env: { ...process.env, NODE_OPTIONS: '', DATABASE_URL: 'postgresql://sedef:olmayan-parola@127.0.0.1:9/veri', BETTER_AUTH_URL: url, GMAIL_USER: '', GMAIL_APP_PASSWORD: '', ABLY_API_KEY: '' },
    })
    let log = ''
    server.stdout.on('data', (chunk: Buffer) => { log += chunk })
    server.stderr.on('data', (chunk: Buffer) => { log += chunk })
    try {
      await expect.poll(async () => (await fetch(url).catch(() => null))?.status, { timeout: 30_000 }).toBe(200)
      expect((await page.goto(url))!.status()).toBe(500)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sayfa açılmadı')
      expect((await page.request.get(`${url}/api/matches`)).status()).toBe(500)
      await expect.poll(() => log).toContain('ECONNREFUSED')
      const leaked = [token, decodeURIComponent(token).split('.')[0]!, email, 'olmayan-parola', 'select ', 'Failed query'].filter(text => log.includes(text))
      expect(leaked).toEqual([])
    } finally {
      server.kill()
    }
  })
})
