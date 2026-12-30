import { expect, test } from '@playwright/test'
import { expectFits, missingImages, phoneSizes, settingsButton, settingsPanel } from './yardimci'

test.describe('Türkçe tarayıcı', () => {
  test.use({ locale: 'tr-TR' })

  test('UTF-8, doğru dil ve yalnız yerel kaynaklar', async ({ page, baseURL }) => {
    const external: string[] = []
    const problems: string[] = []
    page.on('request', request => {
      if (!request.url().startsWith(baseURL!) && !request.url().startsWith('data:')) external.push(request.url())
    })
    page.on('pageerror', error => problems.push(error.message))

    const response = await page.goto('/')
    expect(response?.status()).toBe(200)
    expect(response?.headers()['content-type']).toMatch(/charset=utf-8/i)
    expect(await response?.text()).toContain('<html lang="tr"')
    await expect(page).toHaveTitle('Tavla')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Masaya otur')
    expect(external).toEqual([])
    expect(problems).toEqual([])
  })

  test('dil seçimi sayfa yenilenmeden değişir ve saklanır', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => { document.body.dataset.iz = 'aynı sayfa' })
    await settingsButton(page).click()
    await page.getByRole('button', { name: 'Русский' }).click()

    await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
    await expect(page).toHaveTitle('Tavla · Короткие нарды')
    // Panel açık kalır, oyuncu yeni dili orada görür.
    await expect(settingsPanel(page)).toHaveAccessibleName('Настройки')
    await expect(page.getByRole('group', { name: 'Язык' })).toBeVisible()
    await expect(page.locator('body')).toHaveAttribute('data-iz', 'aynı sayfa')

    const response = await page.reload()
    expect(await response?.text()).toContain('<html lang="ru"')
    await settingsButton(page).click()
    await expect(page.getByRole('button', { name: 'Русский' })).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('Rusça tarayıcı', () => {
  test.use({ locale: 'ru-RU' })

  test('Rusça açılır, telefon boyutlarında taşmaz', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
    for (const size of phoneSizes) await expectFits(page, size)
  })
})

test.describe('desteklenmeyen dil', () => {
  test.use({ locale: 'de-DE' })

  test('Türkçeye döner', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
  })
})

test.describe('betik yüklenmeden', () => {
  test.use({ locale: 'tr-TR', javaScriptEnabled: false })

  test('gönderilen form e-postayı ve şifreyi adrese yazmaz', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('E-posta adresin').fill('oyuncu@example.test')
    await page.getByLabel('Şifren', { exact: true }).fill('gizli-deger')
    const sent = page.waitForRequest(request => request.isNavigationRequest() && request.method() === 'POST')
    await page.getByRole('button', { name: 'Giriş yap' }).click()
    await sent
    await page.waitForLoadState()
    expect(page.url()).not.toMatch(/oyuncu|gizli/)
  })
})

test('çentikli ekranda içerik güvenli alanda kalır', async ({ page, browserName }) => {
  await page.goto('/')
  await expect(page.locator('meta[name=viewport]')).toHaveAttribute('content', /viewport-fit=cover/)
  test.skip(browserName !== 'chromium', 'Çentik taklidi yalnız Chromium CDP ile yapılabiliyor.')

  const screen = page.getByRole('main').locator('..')
  const padding = () => screen.evaluate(element => {
    const style = getComputedStyle(element)
    return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat)
  })
  const [top = 0, right = 0, bottom = 0, left = 0] = await padding()
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, right: 12, bottom: 34, left: 12 } })
  await expect.poll(padding).toEqual([top + 47, right + 12, bottom + 34, left + 12])
})

test('sekme ve telefon simgeleri açılır, önizleme yayında yoktur', async ({ page, request }) => {
  await page.goto('/')
  const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll(links =>
    links.map(link => [link.getAttribute('type'), link.getAttribute('href')!]))
  expect(icons.map(([type]) => type).sort()).toEqual(['image/png', 'image/svg+xml', 'image/x-icon'])
  for (const [type, href] of icons) {
    const response = await request.get(href!)
    expect(response.status(), href!).toBe(200)
    expect(response.headers()['content-type']).toContain(type)
  }
  expect(await missingImages(page)).toEqual([])
  expect(await page.evaluate(() => [...document.fonts].filter(font => font.status === 'loaded').length)).toBeGreaterThanOrEqual(2)
  expect((await request.get('/onizleme/marka')).status()).toBe(404)
  expect((await request.get('/onizleme/oyun')).status()).toBe(404)
})
