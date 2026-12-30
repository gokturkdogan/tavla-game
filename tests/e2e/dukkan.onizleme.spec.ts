import { expect, test, type Page } from '@playwright/test'
import { expectReachable, phoneSizes } from './yardimci'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/matches', route => route.fulfill({ json: { played: 0, won: 0, next: null, matches: [] } }))
})

const card = (page: Page) => page.getByRole('region', { name: /^(Birikimin|Ваши достижения)$/ })

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })

    test('ürün kutusu ve kazanç rehberi telefonda sığar', async ({ page }) => {
      await page.goto('/onizleme/profil')
      const shelves = page.getByRole('tabpanel').getByRole('region')
      await expect(shelves).toHaveCount(6)
      // Her raftan bir ürün: pul, zar, tahta, avatar, çerçeve ve isim kutularının içi ayrıdır.
      for (const open of [card(page).getByRole('button'), ...[0, 1, 2, 3, 4, 5].map(shelf => shelves.nth(shelf).getByRole('listitem').getByRole('button').last())]) {
        await open.click()
        for (const size of phoneSizes) {
          await page.setViewportSize(size)
          const over = await page.getByRole('dialog').evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)
          expect(over, JSON.stringify(size)).toBeLessThanOrEqual(0)
          await expect(page.getByRole('dialog').getByRole('button').last()).toBeInViewport()
        }
        await page.keyboard.press('Escape')
      }
    })
  })
}

test.describe('dükkân', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

  const item = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

  test('alınan ürün altını düşürür ve kartta hemen görünür, çıkarılıp yeniden takılır', async ({ page }) => {
    await page.goto('/onizleme/profil?altin=400')
    await expect(card(page)).toContainText('400')
    const frame = page.getByRole('region', { name: 'Avatar çerçeveleri' }).getByRole('button', { name: /altın$/ }).first()
    const [name, price] = /^(.+), (\d+ altın)/.exec(await frame.innerText())!.slice(1) as [string, string]
    await frame.click()
    const box = page.getByRole('dialog', { name })
    await box.getByRole('button', { name: `${price} karşılığında al` }).click()
    await expect(box.getByRole('status')).toHaveText('Senin oldu ve takıldı.')
    await expect(card(page)).toContainText(String(400 - parseInt(price)))
    await box.getByRole('button', { name: 'Çıkar' }).click()
    await expect(box).toHaveCount(0)

    await item(page, `${name}, senin`).click()
    await box.getByRole('button', { name: 'Tak', exact: true }).click()
    await expect(item(page, `${name}, takılı`)).toBeVisible()
    await expect(card(page)).toContainText(String(400 - parseInt(price)))
  })

  test('süzgeç rafları ayırır, benimkilerde yalnız alınanlar durur', async ({ page }) => {
    await page.goto('/onizleme/profil?altin=400')
    const shelves = page.getByRole('tabpanel').getByRole('region')
    const filter = (name: string) => page.getByRole('group', { name: 'Ürünleri süz' }).getByRole('button', { name, exact: true })
    await expect(filter('Tümü')).toHaveAttribute('aria-pressed', 'true')
    await filter('Zarlar').click()
    await expect(shelves).toHaveCount(1)
    await expect(page.getByRole('region', { name: 'Zarlar' })).toBeVisible()
    await filter('Benimkiler').click()
    await expect(shelves.getByRole('listitem')).toHaveCount(2)
    for (const button of await shelves.getByRole('listitem').getByRole('button').all()) await expect(button).toHaveAccessibleName(/, senin$/)
  })

  test('pul takımı iki rengiyle görünür, alınınca takılır ve çıkarılır', async ({ page }) => {
    await page.goto('/onizleme/profil?altin=400')
    await item(page, 'Gül oyma, 200 altın').click()
    const box = page.getByRole('dialog', { name: 'Gül oyma' })
    await expect(box.getByText('Beyaz oynarken')).toBeVisible()
    await expect(box.getByText('Siyah oynarken')).toBeVisible()
    await box.getByRole('button', { name: '200 altın karşılığında al' }).click()
    await expect(box.getByRole('status')).toHaveText('Senin oldu ve takıldı.')
    await box.getByRole('button', { name: 'Çıkar' }).click()
    await expect(item(page, 'Gül oyma, senin')).toBeVisible()
  })

  for (const { kind, name, price, replay } of [
    { kind: 'zar', name: 'Neon', price: 400, replay: 'Yeniden at' },
    { kind: 'pul', name: 'Neon devre', price: 500, replay: 'Yeniden oynat' },
    { kind: 'tahta', name: 'Gece mavisi', price: 450, replay: 'Yeniden oynat' },
  ]) {
    test(`${kind} kutusu canlı oynar, kapanınca çizimi bırakır`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto('/onizleme/profil?altin=500')
      await item(page, `${name}, ${price} altın`).click()
      const box = page.getByRole('dialog', { name, exact: true })
      const again = box.getByRole('button', { name: replay })
      await expect(again).toBeVisible({ timeout: 20_000 })
      await expect(box.locator('canvas')).toBeVisible()
      await again.click()
      await again.click()
      await page.keyboard.press('Escape')
      await expect(page.locator('canvas')).toHaveCount(0)
      expect(errors).toEqual([])
    })

    test(`azaltılmış harekette ${kind} kutusunda yalnız resim durur`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/onizleme/profil?altin=500')
      await item(page, `${name}, ${price} altın`).click()
      const box = page.getByRole('dialog', { name, exact: true })
      await expect(box.locator('img')).toBeVisible()
      await expect(box.getByRole('button', { name: `${price} altın karşılığında al` })).toBeVisible()
      await expect(box.getByRole('button', { name: replay })).toHaveCount(0)
    })
  }

  for (const size of phoneSizes) {
    test.describe(`${size.width}×${size.height}`, () => {
      test.use({ viewport: size })

      const compact = (page: Page) => page.locator('main [data-acik]')
      const toEnd = (page: Page) => page.evaluate(() => scrollTo(0, document.body.scrollHeight))
      const toStart = (page: Page) => page.evaluate(() => scrollTo(0, 0))
      const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

      test('kaydırınca ad, puan ve altın üstte sabit kalır, başa dönünce kapanır', async ({ page }) => {
        await page.goto('/onizleme/profil?altin=12345')
        await expect(card(page)).toBeVisible()
        await expect(compact(page)).toBeHidden()
        await toEnd(page)
        await expect(compact(page)).toBeInViewport({ ratio: 1 })
        for (const text of ['Işıl Щукина', '1.840', '12.345']) await expect(compact(page).getByText(text)).toBeInViewport({ ratio: 1 })
        await expect.poll(async () => (await compact(page).boundingBox())!.y).toBe(0)
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        await toStart(page)
        await expect(compact(page)).toBeHidden()
      })

      test('sekmeler özetin altında sabit kalır, seçilen bölüm başından açılır', async ({ page }) => {
        const tabs = page.getByRole('tablist')
        const expectOpen = async (name: string) => {
          await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true')
          await expect(tabs, name).toHaveAttribute('data-sabit', 'true')
          await expect(compact(page), name).toBeInViewport({ ratio: 1 })
          const [bar, menu, panel] = await Promise.all([compact(page), tabs, page.getByRole('tabpanel')].map(async part => (await part.boundingBox())!))
          expect(Math.abs(menu!.y - bar!.y - bar!.height), `${name} özetle sekme arası`).toBeLessThanOrEqual(1)
          expect(Math.abs(panel!.y - menu!.y - menu!.height), `${name} bölümün başı`).toBeLessThanOrEqual(5)
          expect(await overflow(page), name).toBeLessThanOrEqual(0)
        }
        await page.goto('/onizleme/profil')
        await expect(tabs).toHaveAttribute('data-sabit', 'false')
        for (const name of ['Arkadaşlarım', 'Sıralama', 'Maçlar', 'Dükkân']) {
          await toEnd(page)
          await expect(tabs, name).toHaveAttribute('data-sabit', 'true')
          // Oyuncu da görünmeyen sekme için önce satırı kaydırır. Playwright'a kalırsa bütün sayfa da kayabilir.
          await page.getByRole('tab', { name }).evaluate(tab => tab.parentElement!.scrollTo({ left: (tab as HTMLElement).offsetLeft - 16, behavior: 'instant' }))
          await page.getByRole('tab', { name }).click()
          await expectOpen(name)
        }
        await toEnd(page)
        // Sabit sekmeye odaklanmak sayfayı kaydırmaz.
        const before = await page.evaluate(() => scrollY)
        await page.evaluate(() => (document.activeElement as HTMLElement).blur())
        await page.getByRole('tab', { name: 'Dükkân' }).focus()
        expect(await page.evaluate(() => scrollY)).toBe(before)
        await page.keyboard.press('ArrowRight')
        await expect(page.getByRole('tab', { name: 'Arkadaşlarım' })).toBeFocused()
        await expectOpen('Arkadaşlarım')
        await toStart(page)
        await expect(tabs).toHaveAttribute('data-sabit', 'false')
      })
    })
  }

  test('altın yetmezse ne kadar eksik olduğu yazar ve alınamaz', async ({ page }) => {
    await page.goto('/onizleme/profil?altin=5')
    await page.getByRole('region', { name: 'İsim efektleri' }).getByRole('button').first().click()
    const box = page.getByRole('dialog')
    await expect(box.getByRole('status')).toContainText(/^\d+ altın daha gerekiyor\. Altın galibiyetten ve günlük sandıktan gelir\.$/)
    await expect(box.getByRole('button', { name: /karşılığında al$/ })).toBeDisabled()
  })

  test('sıralamada oyuncu ilk listede olmasa da kendi yerini görür', async ({ page }) => {
    await page.goto('/onizleme/profil')
    // Bölümler ok tuşuyla da gezilir.
    await page.getByRole('tab', { name: 'Dükkân' }).focus()
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Sıralama' })).toBeFocused()
    const rows = page.getByRole('tabpanel').getByRole('listitem')
    await expect(rows).toHaveCount(6)
    await expect(rows.first()).toContainText('18.450')
    await expect(rows.last()).toContainText('34')
    await expect(rows.last()).toContainText('sen')
    await expectReachable(page, phoneSizes[0]!)
  })

  test('hareketi azaltan oyuncuda avatar ve isim efekti durur', async ({ page }) => {
    const running = () => page.getByRole('tabpanel').evaluate(panel => panel.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running').length)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/onizleme/profil')
    await expect.poll(running).toBeGreaterThan(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(running).toBe(0)
  })
})

test('dönen avatar çerçevesi dar ekranı yana kaydırmaz', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize(phoneSizes[0]!)
  await page.goto('/onizleme/lobi')
  await expect(page.locator('header [data-cerceve]')).toBeVisible()
  const wide = await page.evaluate(() => {
    const spins = document.querySelector('header [data-cerceve]')!.getAnimations({ subtree: true })
    if (spins.length === 0) throw new Error('Çerçeve dönmüyor')
    return Array.from({ length: 24 }, (_, i) => {
      for (const spin of spins) {
        spin.pause()
        spin.currentTime = Number(spin.effect!.getComputedTiming().duration) * i / 24
      }
      return document.documentElement.scrollWidth - innerWidth
    })
  })
  expect(Math.max(...wide)).toBe(0)
})
