import { expect, test } from '@playwright/test'
import { expectFits, missingImages, phoneSizes } from './yardimci'

const desktop = { width: 1280, height: 800 }

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })

    for (const path of ['/onizleme/giris', '/onizleme/lobi']) {
      test(`${path} her boyutta sığar, görseller yüklenir`, async ({ page }) => {
        const problems: string[] = []
        page.on('pageerror', error => problems.push(error.message))
        page.on('console', message => { if (message.type() === 'error') problems.push(message.text()) })
        await page.goto(path)
        await expect(page.locator('html')).toHaveAttribute('lang', locale.slice(0, 2))
        expect(await missingImages(page)).toEqual([])
        for (const size of [...phoneSizes, desktop]) await expectFits(page, size)
        expect(problems).toEqual([])
      })
    }
  })
}

test.describe('dil değişimi', () => {
  test.use({ locale: 'tr-TR' })

  test('yazılan e-postayı ve görünen hatayı korur', async ({ page }) => {
    await page.goto('/onizleme/giris')
    await page.getByRole('button', { name: 'Kodu gönder' }).click()
    const email = page.getByRole('textbox')
    await expect(email).toBeFocused()
    await expect(email).toHaveAccessibleDescription('E-posta adresini yaz.')

    await email.fill('ışıl@')
    await page.getByRole('button', { name: 'Kodu gönder' }).click()
    await page.getByRole('button', { name: 'Русский' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Садитесь за доску')
    await expect(email).toHaveValue('ışıl@')
    await expect(email).toHaveAccessibleName('Ваша электронная почта')
    await expect(email).toHaveAccessibleDescription(/Похоже, адрес неполный/)

    await email.fill('deneme@example.com')
    await expect(email).toHaveAttribute('aria-invalid', 'false')
    await page.getByRole('button', { name: 'Türkçe' }).click()
    await expect(email).toHaveValue('deneme@example.com')
  })
})

test.describe('Rusça lobi', () => {
  test.use({ locale: 'ru-RU' })

  test('çoğul, sayı ve profil adı doğru okunur', async ({ page }) => {
    await page.goto('/onizleme/lobi')
    await expect(page.getByText('Одна партия, 90 секунд на ход.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Işıl Щукина, открыть профиль' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Быстрая игра' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Играть с другом' })).toBeVisible()
  })
})
