import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { phoneSizes } from './yardimci'

const flame = (page: Page) => page.getByRole('button', { name: /^(Günlük sandık|Сундук дня), / })
const box = (page: Page) => page.getByRole('dialog', { name: /^(Günlük sandık|Сундук дня)$/ })
const openButton = (page: Page) => box(page).getByRole('button', { name: /^(Sandığı aç|Открыть сундук)$/ })
/** Sahne hediyeyi yerine oturtunca adı yazılır. */
const won = (page: Page) => box(page).getByText(/^(Kazandın|Ваш подарок): /)

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })

    test('kutu telefonda kaydırmadan sığar, sandık açılınca boy değiştirmez ve erişilebilirdir', async ({ page }) => {
      test.setTimeout(60_000)
      await page.goto('/onizleme/lobi?gun=7&urun=isim-galaksi')
      await flame(page).click()
      const heights: number[][] = []
      const measure = async () => {
        const found: number[] = []
        for (const size of phoneSizes) {
          await page.setViewportSize(size)
          const label = `${size.width}×${size.height}`
          const { over, clipped, height } = await box(page).evaluate(dialog => ({
            over: [...dialog.querySelectorAll<HTMLElement>('div')].filter(({ scrollHeight, clientHeight, scrollWidth, clientWidth }) => scrollHeight > clientHeight + 1 || scrollWidth > clientWidth + 1).map(element => element.className),
            clipped: [...dialog.querySelectorAll<HTMLElement>('p, button, b, h2')].filter(element => element.offsetWidth > 1 && element.scrollWidth > element.clientWidth + 1).map(element => element.innerText),
            height: (dialog as HTMLElement).offsetHeight,
          }))
          expect(over, `${label} kayan içerik`).toEqual([])
          expect(clipped, `${label} taşan metin`).toEqual([])
          for (const button of await box(page).getByRole('button').all()) {
            await expect(button, label).toBeInViewport({ ratio: 1 })
            expect((await button.boundingBox())!.height, label).toBeGreaterThanOrEqual(44)
          }
          found.push(height)
        }
        heights.push(found)
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).exclude('nextjs-portal').analyze()
        expect(violations.flatMap(({ id, nodes }) => nodes.map(({ target }) => `${id} · ${target.join(' ')}`))).toEqual([])
      }
      await measure()
      await openButton(page).click()
      await expect(won(page)).toBeVisible({ timeout: 20_000 })
      await measure()
      expect(heights[1]).toEqual(heights[0])
    })
  })
}

test.describe('sandık', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

  test('günde bir kez kendiliğinden açılır, sonra yalnız alev düğmesiyle', async ({ page }) => {
    await page.goto('/onizleme/lobi?gun=1&kendi=1')
    await expect(box(page)).toBeVisible()
    await expect(box(page)).toContainText('Serin bugün başlıyor')
    await page.keyboard.press('Escape')
    await expect(box(page)).toBeHidden()
    await page.reload()
    await expect(flame(page)).toBeVisible()
    await page.waitForTimeout(1500)
    await expect(box(page)).toBeHidden()
    await flame(page).click()
    await expect(openButton(page)).toBeVisible()
  })

  test('sandık açılınca seri artar, hediye takılır ve kutu yeniden açılınca hediye durur', async ({ page }) => {
    await page.goto('/onizleme/lobi?gun=3&urun=cerceve-gul')
    await expect(flame(page)).toHaveAccessibleName('Günlük sandık, 2 günlük seri, sandığın hazır')
    await flame(page).click()
    await expect(box(page).locator('[data-canli="true"]')).toBeVisible({ timeout: 20_000 })
    await openButton(page).click()
    await expect(won(page)).toHaveText('Kazandın: 10 altın ve Gül bahçesi', { timeout: 20_000 })
    await expect(box(page)).toContainText('3 günlük seri')
    await box(page).getByRole('button', { name: 'Tak', exact: true }).click()
    await expect(box(page).getByRole('status')).toHaveText('Taktın, artık üstünde.')
    await box(page).getByRole('button', { name: 'Kapat' }).click()
    await expect(flame(page)).toHaveAccessibleName('Günlük sandık, 3 günlük seri')
    await flame(page).click()
    await expect(won(page)).toBeVisible({ timeout: 20_000 })
    await expect(openButton(page)).toHaveCount(0)
  })

  test('bağlantı koparsa neden yazılır ve sandık yeniden denenir', async ({ page }) => {
    await page.goto('/onizleme/lobi?gun=2&hata=baglanti')
    await flame(page).click()
    await openButton(page).click()
    await expect(box(page).getByRole('status')).toHaveText('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.')
    await expect(box(page).getByRole('status')).toBeFocused()
    await expect(openButton(page)).toBeEnabled()
    await expect(flame(page)).toHaveAccessibleName(/sandığın hazır$/)
  })

  test('3D açılamayan cihazda sandığın resmi kalır, hediye yine söylenir', async ({ page }) => {
    await page.addInitScript(() => {
      const own = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith('webgl') ? null : own.call(this, type, ...rest)
      } as typeof HTMLCanvasElement.prototype.getContext
    })
    await page.goto('/onizleme/lobi?gun=6')
    await flame(page).click()
    await openButton(page).click()
    await expect(won(page)).toHaveText('Kazandın: 80 altın')
    await expect(box(page).locator('[data-canli="false"] svg')).toBeVisible()
  })

  test('azaltılmış harekette hediye beklemeden görünür', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/onizleme/lobi?gun=5&urun=zar-neon')
    await flame(page).click()
    await expect(box(page).locator('[data-canli="true"]')).toBeVisible({ timeout: 20_000 })
    await openButton(page).click()
    await expect(won(page)).toHaveText('Kazandın: 10 altın ve Neon', { timeout: 20_000 })
  })
})
