import { expect, test, type Page } from '@playwright/test'
import { phoneSizes, setHidden } from './yardimci'

// 3D açamayan veya ekran kartı bağlamını yitiren cihaz. Oyun aynı akışla sade tahtada sürer.
test.describe.configure({ timeout: 90_000 })

const board = (page: Page, name = 'Tavla masası') => page.getByRole('group', { name, exact: true })
const cell = (page: Page, name: string) => board(page).getByRole('button', { name, exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const canvas = (page: Page) => page.locator('[data-hazir="true"] canvas')
const status = (page: Page) => page.locator('main section p[role=status]')
const withoutWebgl = (page: Page) => page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
const loseContext = (page: Page) => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
  canvas.dataset.eski = ''
  canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
})

test.describe('WebGL olmayan tarayıcı', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 }, hasTouch: true })

  test('hane hane oynanır, geri alınır, onaylanır ve sıra geçer', async ({ page }) => {
    await withoutWebgl(page)
    await page.goto('/onizleme/oyun?zar=31,64')
    await expect(page.getByText('3D masa açılamadı, sade tahtayla oynayabilirsin.')).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(board(page).getByRole('button')).toHaveCount(28)
    await button(page, 'Zar at').click()
    await expect(status(page)).toContainText('Oynanacak pulu seç')

    // Oynanamayan yer soluk okunur ve dokununca bir şey olmaz.
    await expect(cell(page, '12. hane, 5 siyah')).toHaveAttribute('aria-disabled', 'true')
    await cell(page, '12. hane, 5 siyah').tap({ force: true })
    await expect(status(page)).toContainText('Oynanacak pulu seç')

    await cell(page, '8. hane, 3 beyaz').tap()
    await expect(cell(page, '8. hane, 3 beyaz')).toHaveAttribute('aria-pressed', 'true')
    await cell(page, '5. hane, boş').tap()
    await expect(cell(page, '5. hane, 1 beyaz')).toBeVisible()
    await expect(cell(page, '8. hane, 2 beyaz')).toBeVisible()
    await button(page, 'Geri al').click()
    await expect(cell(page, '5. hane, boş')).toBeVisible()
    await expect(cell(page, '8. hane, 3 beyaz')).toBeVisible()

    await cell(page, '8. hane, 3 beyaz').tap()
    await cell(page, '5. hane, boş').tap()
    await cell(page, '6. hane, 5 beyaz').tap()
    await cell(page, '5. hane, 1 beyaz').tap()
    await expect(status(page)).toContainText('Hamle hazır, onayla')
    await button(page, 'Hamleyi onayla').click()
    await expect(status(page)).toContainText('Sıra siyahta')
    await expect(cell(page, '5. hane, 2 beyaz')).toBeVisible()
  })

  test('kırma ve bardan giriş hanede yazıyla da okunur, siyah kendi tarafından bakar', async ({ page }) => {
    await withoutWebgl(page)
    await page.goto('/onizleme/oyun?sahne=ikiyol&zar=31')
    await button(page, 'Zar at').click()
    await cell(page, '13. hane, 2 beyaz').tap()
    await cell(page, '10. hane, 1 siyah. Kırar').tap()
    await expect(cell(page, 'Bar, 1 siyah')).toBeVisible()
    await expect(cell(page, '10. hane, 1 beyaz')).toBeVisible()

    await page.goto('/onizleme/oyun?bakis=B')
    // Aynı açılışta iki oyuncu da kendi evini sağ altta 1–6 diye görür.
    await expect(cell(page, '6. hane, 5 siyah')).toBeVisible()
    const [own, rival] = [(await cell(page, '6. hane, 5 siyah').boundingBox())!, (await cell(page, '19. hane, 5 beyaz').boundingBox())!]
    expect([own.y > rival.y, own.x]).toEqual([true, rival.x])
  })

  test('klavyeyle masadaki aynı düğmelerden oynanır', async ({ page }) => {
    await withoutWebgl(page)
    await page.goto('/onizleme/oyun?zar=31')
    await expect(button(page, 'Zar at')).toBeEnabled()
    await button(page, 'Zar at').focus()
    await page.keyboard.press('Enter')
    await expect(status(page)).toContainText('Oynanacak pulu seç')
    await button(page, '8. haneden oyna').focus()
    await page.keyboard.press('Enter')
    await button(page, '5. hane').focus()
    await page.keyboard.press('Enter')
    await expect(cell(page, '5. hane, 1 beyaz')).toBeVisible()
  })
})

for (const { locale, name, note } of [
  { locale: 'tr-TR', name: 'Tavla masası', note: /sade tahtayla/ },
  { locale: 'ru-RU', name: 'Доска для нардов', note: /на простой/ },
]) {
  test.describe(`sade tahta sığar · ${locale}`, () => {
    test.use({ locale })
    test('bütün haneler görünür ve pullar hanesinden taşmaz', async ({ page }) => {
      await withoutWebgl(page)
      await page.goto('/onizleme/mac?durum=hamle')
      await expect(page.getByText(note)).toBeVisible()
      for (const size of phoneSizes) {
        await page.setViewportSize(size)
        const label = `${size.width}×${size.height}`
        const problems = await board(page, name).evaluate(element => {
          const frame = element.getBoundingClientRect()
          const panel = document.querySelector('main section:not(dialog *)')!.getBoundingClientRect()
          const apart = frame.bottom <= panel.top + 1 || frame.right <= panel.left + 1
          const spilled = [...element.querySelectorAll('button')].filter(cell => {
            const box = cell.getBoundingClientRect()
            return box.width < 18 || [...cell.children].some(child => {
              const inner = child.getBoundingClientRect()
              return inner.top < box.top - 1 || inner.bottom > box.bottom + 1 || inner.left < box.left - 1 || inner.right > box.right + 1
            })
          })
          return [...(apart ? [] : ['panele biniyor']), ...(frame.left >= 0 && frame.right <= innerWidth && frame.top >= 0 ? [] : ['ekrandan taşıyor']), ...spilled.map(cell => cell.getAttribute('aria-label'))]
        })
        expect(problems, label).toEqual([])
      }
    })
  })
}

test.describe('ekran kartı bağlamı', () => {
  test.use({ locale: 'tr-TR' })

  test('art arda dört kayıpta sade tahtaya geçer, oyun kaldığı yerden sürer', async ({ page }) => {
    await page.goto('/onizleme/oyun?zar=31')
    await expect(canvas(page)).toHaveCount(1, { timeout: 20_000 })
    await button(page, 'Zar at').click()
    await expect(status(page)).toContainText('Oynanacak pulu seç', { timeout: 15_000 })
    for (let loss = 1; loss <= 4; loss++) {
      await loseContext(page)
      if (loss < 4) await expect(page.locator('[data-hazir="true"] canvas:not([data-eski])')).toHaveCount(1, { timeout: 20_000 })
    }
    await expect(cell(page, '8. hane, 3 beyaz')).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(status(page)).toContainText('Oynanacak pulu seç')
    await cell(page, '8. hane, 3 beyaz').click()
    await cell(page, '5. hane, boş').click()
    await expect(cell(page, '5. hane, 1 beyaz')).toBeVisible()
  })

  test('arka planda giden bağlam oyuncu dönünce son tahtayla kurulur', async ({ page }) => {
    await page.goto('/onizleme/oyun?zar=31')
    await expect(canvas(page)).toHaveCount(1, { timeout: 20_000 })
    await setHidden(page, true)
    await loseContext(page)
    await page.waitForTimeout(500)
    await expect(page.locator('canvas:not([data-eski])')).toHaveCount(0)
    await setHidden(page, false)
    await expect(page.locator('[data-hazir="true"] canvas:not([data-eski])')).toHaveCount(1, { timeout: 20_000 })
    await expect(button(page, 'Zar at')).toBeEnabled()
  })
})

test('3D parçası inmezse oyun sade tahtada başlar, inince masa gelir', async ({ page }) => {
  let blocked = true
  await page.route(/chunks\/src_scene_/, route => (blocked ? route.abort() : route.continue()))
  await page.goto('/onizleme/mac?durum=hamle')
  await expect(page.getByText(/sade tahtayla/)).toBeVisible({ timeout: 20_000 })
  blocked = false
  await expect(canvas(page)).toHaveCount(1, { timeout: 30_000 })
  await expect(board(page)).toHaveCount(0)
})
