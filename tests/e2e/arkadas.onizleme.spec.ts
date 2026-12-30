import { expect, test, type Page } from '@playwright/test'

test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

const group = (page: Page, name: string) => page.getByRole('tabpanel').locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })
const note = (page: Page) => page.getByRole('tabpanel').getByRole('status')
const tab = (page: Page) => page.getByRole('tab', { name: /^Arkadaşlarım/ })

test.describe('arkadaşlarım', () => {
  test('gelen istek kabul edilir veya silinir, sekmedeki sayı düşer', async ({ page }) => {
    await page.goto('/onizleme/profil?bolum=arkadaslar')
    await expect(tab(page)).toHaveAccessibleName('Arkadaşlarım 2 yeni istek')
    await group(page, 'Gelen istekler').getByRole('button', { name: 'Kabul et, Çağrı Gümüşoğlu' }).click()
    await expect(note(page)).toHaveText('Çağrı Gümüşoğlu artık arkadaşın.')
    // Düğmesi kaybolan satırdan odak sonuca geçer.
    await expect(note(page)).toBeFocused()
    await expect(group(page, 'Arkadaşların').getByRole('listitem')).toHaveCount(3)
    await expect(tab(page)).toHaveAccessibleName('Arkadaşlarım 1 yeni istek')
    await group(page, 'Gelen istekler').getByRole('button', { name: 'Sil, Деда' }).click()
    await expect(note(page)).toHaveText('İstek silindi.')
    await expect(group(page, 'Gelen istekler')).toHaveCount(0)
    await expect(tab(page)).toHaveAccessibleName('Arkadaşlarım')
  })

  test('adla istek gönderilir, bilinmeyen ad kutunun altında söylenir, istek geri çekilir', async ({ page }) => {
    await page.goto('/onizleme/profil?bolum=arkadaslar&arkadas=yok')
    await expect(page.getByText(/^Henüz arkadaşın yok\./)).toBeVisible()
    const [name, send] = [page.getByLabel('Oyuncu adı'), page.getByRole('button', { name: 'İstek gönder' })]
    await expect(send).toBeDisabled()
    await name.fill('Yok')
    await send.click()
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await name.fill('Işık Nur')
    await name.press('Enter')
    await expect(note(page)).toHaveText('İstek gönderildi. Işık Nur kabul edince listene girer.')
    await expect(name).toHaveValue('')
    await group(page, 'Yanıt bekleyenler').getByRole('button', { name: 'Geri çek, Işık Nur' }).click()
    await expect(note(page)).toHaveText('İstek geri çekildi.')
    await expect(group(page, 'Yanıt bekleyenler')).toHaveCount(0)
  })

  test('arkadaşlıktan çıkarma önce sorulur', async ({ page }) => {
    await page.goto('/onizleme/profil?bolum=arkadaslar')
    const [remove, box] = [group(page, 'Arkadaşların').getByRole('button', { name: 'Çıkar, Şule' }), page.getByRole('dialog', { name: 'Arkadaşlıktan çıkar' })]
    await remove.click()
    await box.getByRole('button', { name: 'Vazgeç' }).click()
    await expect(remove).toBeFocused()
    await remove.click()
    await expect(box).toContainText('Şule listenden çıkar')
    await box.getByRole('button', { name: 'Çıkar' }).click()
    await expect(note(page)).toHaveText('Şule listenden çıkarıldı.')
    await expect(remove).toHaveCount(0)
  })
})

test('dar ekranda sekme satırı yana kayar, seçilen bölüm görünür kalır', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/onizleme/profil')
  const last = page.getByRole('tab', { name: 'Maçlar' })
  await expect(last).not.toBeInViewport({ ratio: 1 })
  await page.getByRole('tab', { name: 'Dükkân' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(last).toBeInViewport({ ratio: 1 })
  // Yataydan dikeye dönen telefonda da yerini korur.
  await page.setViewportSize({ width: 844, height: 390 })
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(last).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})
