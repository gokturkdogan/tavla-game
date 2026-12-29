import { devices, expect, test, type Page } from '@playwright/test'
import { expectFits, phoneSizes } from './yardimci'

const lobby = '/onizleme/lobi'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** Chrome'un kurulum teklifi. Gerçeği yalnız kurulabilir gerçek tarayıcıda gelir. */
const offer = (page: Page) => page.evaluate(() => {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: () => { document.documentElement.dataset.soruldu = String(Number(document.documentElement.dataset.soruldu ?? 0) + 1); return Promise.resolve() },
  })
  window.dispatchEvent(event)
  return event.defaultPrevented
})
const asInstalled = (page: Page) => page.addInitScript(() => {
  const real = window.matchMedia.bind(window)
  window.matchMedia = query => (query.includes('display-mode: standalone') ? Object.assign(new EventTarget(), { matches: true, media: query }) as unknown as MediaQueryList : real(query))
})

test.describe('Chrome kurulumu', () => {
  test.use({ locale: 'tr-TR' })

  test('düğme yalnız tarayıcı teklif edince görünür, teklif bir kez kullanılır', async ({ page }) => {
    await page.goto(lobby)
    await expect(button(page, 'Nasıl oynanır?')).toBeVisible()
    await expect(button(page, 'Uygulamayı yükle')).toHaveCount(0)
    expect(await offer(page)).toBe(true)
    await button(page, 'Uygulamayı yükle').click()
    await expect(page.locator('html')).toHaveAttribute('data-soruldu', '1')
    await expect(button(page, 'Uygulamayı yükle')).toHaveCount(0)
    // Oyuncu vazgeçtiyse tarayıcı yeniden teklif edebilir. Kurunca düğme gider.
    await offer(page)
    await expect(button(page, 'Uygulamayı yükle')).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    await expect(button(page, 'Uygulamayı yükle')).toHaveCount(0)
    await expect(button(page, 'Hemen oyna')).toBeEnabled()
  })

  test('uygulama olarak açıkken kurulum önerilmez', async ({ page }) => {
    await asInstalled(page)
    await page.goto(lobby)
    await offer(page)
    await expect(button(page, 'Nasıl oynanır?')).toBeVisible()
    await expect(button(page, 'Uygulamayı yükle')).toHaveCount(0)
  })
})

for (const { locale, open, close, steps } of [
  { locale: 'tr-TR', open: 'Ana ekrana ekle', close: 'Kapat', steps: [/Paylaş/, /Ana Ekrana Ekle/, /Ekle/] },
  { locale: 'ru-RU', open: 'На главный экран', close: 'Закрыть', steps: [/Поделиться/, /На экран „Домой“/, /Добавить/] },
]) {
  test.describe(`iPhone · ${locale}`, () => {
    test.use({ locale, userAgent: devices['iPhone 15'].userAgent })

    test('ana ekrana ekleme adım adım anlatılır ve her telefonda sığar', async ({ page }) => {
      await page.goto(lobby)
      for (const size of phoneSizes) {
        await expectFits(page, size)
        await button(page, open).click()
        const sheet = page.getByRole('dialog', { name: open })
        await expect(sheet.getByRole('listitem')).toHaveText(steps)
        const { x, y, width, height } = (await sheet.boundingBox())!
        expect(x >= 0 && y >= 0 && x + width <= size.width && y + height <= size.height, `${size.width}×${size.height}`).toBe(true)
        expect(await sheet.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
        await sheet.getByRole('button', { name: close }).click()
        await expect(sheet).toBeHidden()
      }
    })

    test('ana ekrandan açılınca veya uygulama içi tarayıcıda anlatım yoktur', async ({ page, browser }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
      await page.goto(lobby)
      await expect(page.getByRole('button').first()).toBeVisible()
      await expect(button(page, open)).toHaveCount(0)

      const inApp = await browser.newPage({ locale, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]' })
      await inApp.goto(page.url())
      await expect(inApp.getByRole('button').first()).toBeVisible()
      await expect(button(inApp, open)).toHaveCount(0)
      await inApp.close()
    })
  })
}

test('dondurulmuş sayfa geri gelince içerik sunucudan yenilenir', async ({ page }) => {
  await page.goto(lobby)
  await expect(page.getByRole('button').first()).toBeVisible()
  const refreshed = page.waitForRequest(request => request.headers().rsc === '1')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await refreshed
})
