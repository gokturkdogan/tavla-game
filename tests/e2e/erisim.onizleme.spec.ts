import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { settingsButton } from './yardimci'

/** WCAG 2.2 AA. Yalnız kural adı, öğe ve nedeni döner, sayfa dökülmez. */
async function audit(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).exclude('nextjs-portal').analyze()
  return violations.flatMap(({ id, nodes }) => nodes.map(({ target, any, all }) => `${id} · ${target.join(' ')} · ${(any[0] ?? all[0])?.message ?? ''}`))
}

const lobby = ['lobi', 'mac', 'arama', 'oda', 'kodsuz', 'davet', 'aciliyor', 'arkadas'].map(screen => `/onizleme/lobi?ekran=${screen}`)
const profile = ['dukkan', 'arkadaslar', 'siralama', 'maclar'].map(tab => `/onizleme/profil?bolum=${tab}`)
const match = ['sira', 'pas&koltuk=B', 'toplama&koltuk=B', 'sure&rakip=accepted', 'teslim&rakip=gone', 'katmerli'].map(query => `/onizleme/mac?durum=${query}`)

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(`erişilebilirlik ${locale}`, () => {
    test.use({ locale })

    test('giriş, lobi ve profil', async ({ page }) => {
      // On beşten çok sayfa sırayla açılır, makine yüklüyken 30 saniye yetmez.
      test.setTimeout(60_000)
      await page.route('**/api/matches', route => route.fulfill({ json: { played: 0, won: 0, next: null, matches: [] } }))
      const found: string[] = []
      for (const path of ['/onizleme/giris', ...lobby, '/onizleme/lobi?hata=baglanti', '/onizleme/antrenman', ...profile, '/onizleme/profil?ekran=kur']) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        found.push(...(await audit(page)).map(text => `${path} · ${text}`))
      }
      expect(found).toEqual([])
    })

    test('ayar paneli', async ({ page }) => {
      const found: string[] = []
      for (const path of ['/onizleme/giris', '/onizleme/lobi']) {
        await page.goto(path)
        await settingsButton(page).click()
        // Kayan panelin yarı saydam zemini karşıtlık ölçümünü bozar.
        await page.waitForTimeout(400)
        found.push(...(await audit(page)).map(text => `${path} ayarlar · ${text}`))
      }
      expect(found).toEqual([])
    })

    test('maç, sonuç ve menüler', async ({ page }) => {
      // Yedi kez 3D masa açılır, yazılım çizicili CI makinesinde her biri birkaç saniye sürer.
      test.setTimeout(90_000)
      await page.route('**/api/matches/onizleme**', route => route.fulfill({ json: {} }))
      const found: string[] = []
      for (const path of match) {
        await page.goto(path)
        await expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
        await page.waitForTimeout(300)
        found.push(...(await audit(page)).map(text => `${path} · ${text}`))
      }
      await page.goto(match[0]!)
      await expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
      await page.getByRole('button', { name: /^(Masaya ikram söyle|Заказать к столу)$/ }).click()
      found.push(...(await audit(page)).map(text => `ikram · ${text}`))
      await page.getByRole('dialog').getByRole('button', { name: /^(Kapat|Закрыть)$/ }).click()
      // Ses ayarları maç menüsünün içinden açılır.
      for (const open of [/^(Maç menüsü|Меню партии)$/, /^(Ses ayarları|Настройки звука)$/]) {
        await page.getByRole('button', { name: open }).click()
        found.push(...(await audit(page)).map(text => `${open} · ${text}`))
      }
      expect(found).toEqual([])
    })
  })
}

test.describe('klavye', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

  test('her odak durağı görünür çerçeve taşır', async ({ page }) => {
    for (const path of ['/onizleme/giris', '/onizleme/lobi', '/onizleme/profil', '/onizleme/profil · ayarlar', '/onizleme/oyun?zar=61']) {
      const [address, panel] = path.split(' · ')
      await page.goto(address!)
      await expect(page.getByRole('heading').or(page.locator('[data-hazir="true"]')).first()).toBeVisible({ timeout: 20_000 })
      if (panel) await settingsButton(page).click()
      const missing: string[] = []
      const seen = new Set<string>()
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab')
        const focus = await page.evaluate(() => {
          const element = document.activeElement as HTMLElement | null
          if (!element || element === document.body || element.closest('nextjs-portal')) return null
          const around = [element, element.parentElement!, element.nextElementSibling].filter(item => item instanceof HTMLElement)
          const visible = around.some(item => {
            const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(item!)
            return (outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2) || boxShadow !== 'none'
          })
          const { width } = element.getBoundingClientRect()
          return { name: element.outerHTML.slice(0, 90), visible, width }
        })
        if (!focus || seen.has(focus.name)) break
        seen.add(focus.name)
        if (!focus.visible) missing.push(focus.name)
      }
      expect(seen.size, path).toBeGreaterThan(1)
      expect(missing, path).toEqual([])
    }
  })
})
