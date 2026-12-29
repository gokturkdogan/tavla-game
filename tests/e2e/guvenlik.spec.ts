import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { expectFits, phoneSizes, watchPolicy } from './yardimci'

test.use({ locale: 'tr-TR' })

test('her sayfa kendi betik iznini taşır, enjekte edilen betik çalışmaz', async ({ page, request }) => {
  const nonces = new Set<string>()
  for (const path of ['/', '/davet', '/profil', '/mac/yok', '/boyle-bir-sayfa-yok']) {
    const response = await request.get(path)
    const policy = response.headers()['content-security-policy']!
    const nonce = /'nonce-([^']+)'/.exec(policy)![1]!
    nonces.add(nonce)
    const html = await response.text()
    const scripts = html.match(/<script\b[^>]*>/g)!
    expect(scripts.length, path).toBeGreaterThan(3)
    expect(scripts.filter(tag => !tag.includes(`nonce="${nonce}"`)), path).toEqual([])
    expect(html, path).not.toMatch(/<style|\sstyle=/)
    expect(response.headers(), path).toMatchObject({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' })
    expect(response.headers()['x-powered-by']).toBeUndefined()
  }
  expect(nonces.size).toBe(5)

  const blocked = await watchPolicy(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Masaya otur')
  await page.getByRole('button', { name: 'Русский' }).click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Masaya otur')
  expect(blocked).toEqual([])
  const ran = await page.evaluate(async () => {
    const holder = document.createElement('div')
    holder.innerHTML = '<img src="/yok.png" onerror="window.sizdi = true">'
    document.body.append(holder)
    const outside = await fetch('https://example.com/').then(() => true, () => false)
    await new Promise(resolve => setTimeout(resolve, 500))
    return 'sizdi' in window || outside
  })
  expect(ran).toBe(false)
  expect(blocked.map(text => text.split(' · ')[0]).sort()).toEqual(['connect-src', 'script-src-attr'])
})

test('çevrimdışı ekran yalnız kendi betiğine izin verir', async ({ page }) => {
  const blocked = await watchPolicy(page)
  const response = await page.goto('/cevrimdisi')
  expect(response!.headers()['content-security-policy']).not.toMatch(/unsafe|nonce/)
  await expect(page.getByRole('button', { name: 'Tekrar dene' })).toHaveCSS('background-color', 'rgb(202, 167, 106)')
  await expect(page).toHaveTitle('Sedef · Tavla')
  expect(blocked).toEqual([])
})

for (const { locale, missing, home, failed, retry, start } of [
  { locale: 'tr-TR', missing: 'Bu sayfa yok', home: 'Ana ekrana dön', failed: 'Sayfa açılmadı', retry: 'Tekrar dene', start: 'Masaya otur' },
  { locale: 'ru-RU', missing: 'Такой страницы нет', home: 'На главную', failed: 'Страница не открылась', retry: 'Повторить', start: 'Садитесь за доску' },
]) {
  test.describe(locale, () => {
    test.use({ locale })

    test('olmayan adres kendi dilinde açıklanır ve başa döndürür', async ({ page }) => {
      expect((await page.goto('/boyle-bir-sayfa-yok'))!.status()).toBe(404)
      const title = page.getByRole('heading', { level: 1 })
      await expect(title).toHaveText(missing)
      for (const size of phoneSizes) await expectFits(page, size)
      await page.getByRole('button', { name: home }).click()
      await expect(title).toHaveText(start)
    })

    test('sunucu sayfayı üretemezse oyuncu ne yapacağını görür, ayrıntı sızmaz', async ({ page, context, baseURL }) => {
      // Bu sunucunun ayarları boştur, oturum çerezi gelince üyelik okuması hata verir.
      await context.addCookies([{ name: 'sedef.session_token', value: 'gizli-belirtec', url: baseURL! }])
      const response = await page.goto('/davet')
      expect(response!.status()).toBe(500)
      expect(await response!.text()).not.toMatch(/gizli-belirtec|BETTER_AUTH|DATABASE_URL|tanımlı değil/)
      const title = page.getByRole('heading', { level: 1 })
      await expect(title).toHaveText(failed)
      await expect(page.locator('html')).toHaveAttribute('lang', locale.slice(0, 2))
      for (const size of phoneSizes) await expectFits(page, size)
      await context.clearCookies({ name: 'sedef.session_token' })
      await page.getByRole('button', { name: retry }).click()
      await expect(title).not.toHaveText(failed)
    })
  })
}

test.describe('derleme', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Aynı dosyalar, bir kez okunur.')
  const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })

  test('önizleme, deneme posta kutusu ve sabit zar sayfaları yayında yoktur', async ({ request }) => {
    const previews = readdirSync('src/app/onizleme')
    expect(previews).toContain('posta')
    for (const name of previews) expect((await request.get(`/onizleme/${name}`)).status(), name).toBe(404)
    expect(files('.next/server/app').filter(path => path.includes('onizleme'))).toEqual([])
  })

  test('istemci paketi sunucu kodu, anahtar adı ve kaynak haritası taşımaz', () => {
    const shipped = files('.next/static')
    expect(shipped.filter(path => path.endsWith('.map'))).toEqual([])
    const secret = /DATABASE_URL|BETTER_AUTH_SECRET|GMAIL_|ABLY_API_KEY|postgres(?:ql)?:\/\/|nodemailer|smtp\.gmail|pg_advisory|window\.masa/
    expect(shipped.filter(path => /\.(js|css|json)$/.test(path)).flatMap(path => secret.exec(readFileSync(path, 'utf8'))?.map(found => `${path} · ${found}`) ?? [])).toEqual([])
  })
})
