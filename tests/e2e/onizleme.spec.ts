import { expect, test } from '@playwright/test'
import { chooseLanguage, expectFits, expectReachable, missingImages, screenSizes } from './yardimci'

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })

    const lobby = ['lobi', 'mac', 'arama', 'oda', 'kodsuz', 'davet', 'aciliyor', 'arkadas'].map(screen => `/onizleme/lobi?ekran=${screen}`)
    const profile = ['bolum=dukkan', 'bolum=arkadaslar', 'bolum=arkadaslar&arkadas=yok', 'bolum=siralama', 'bolum=maclar', 'ekran=kur'].map(query => `/onizleme/profil?${query}`)
    // Lobinin en uzun hatası açıklamanın yerine geçince de düğmeler yerinde kalmalı.
    for (const path of ['/onizleme/giris', ...lobby, '/onizleme/lobi?hata=baglanti', '/onizleme/lobi?istek=1', '/onizleme/lobi?istek=12', '/onizleme/lobi?ekran=arkadas&hata=davetBitti', ...profile]) {
      test(`${path} her boyutta sığar, görseller yüklenir`, async ({ page }) => {
        const problems: string[] = []
        page.on('pageerror', error => problems.push(error.message))
        page.on('console', message => { if (message.type() === 'error') problems.push(message.text()) })
        // Telefonda paylaşım penceresi vardır, oda ekranı o hâlde bir düğme daha taşır.
        await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: async () => {}, configurable: true }))
        // Bu sunucuda veritabanı yoktur, maç geçmişi kendi dosyasında denenir.
        await page.route('**/api/matches', route => route.fulfill({ json: { played: 0, won: 0, next: null, matches: [] } }))
        await page.goto(path)
        await expect(page.locator('html')).toHaveAttribute('lang', locale.slice(0, 2))
        expect(await missingImages(page)).toEqual([])
        for (const size of screenSizes) await (path.startsWith('/onizleme/profil') ? expectReachable : expectFits)(page, size)
        expect(problems).toEqual([])
      })
    }
  })
}

const codeStep = [
  { locale: 'tr-TR', register: 'Kayıt ol', send: 'Kodu gönder', title: 'Kodu ve şifreni yaz', password: 'Şifren', finish: 'Kaydı tamamla', wrong: /^Bu kod geçerli değil/, enter: 'Giriş yap', refused: /^E-posta veya şifre yanlış/ },
  { locale: 'ru-RU', register: 'Регистрация', send: 'Получить код', title: 'Код и пароль', password: 'Пароль', finish: 'Создать аккаунт', wrong: /^Код не подошёл/, enter: 'Войти', refused: /^Неверная почта или пароль/ },
]
for (const { locale, register, send, title, password, finish, wrong, enter, refused } of codeStep) {
  test.describe(`giriş adımları ${locale}`, () => {
    test.use({ locale })

    for (const [address, expectLayout] of [
      ['ayse.yilmaz@example.com', expectFits],
      ['cok.uzun.bir.eposta.adresi.olan.oyuncu@posta.example.com', expectReachable],
    ] as const) test(`${address} ile kayıt her boyutta sığar, doğru kod ve şifre girişi bitirir`, async ({ page }) => {
      await page.goto('/onizleme/giris')
      await page.getByRole('button', { name: register }).click()
      await page.getByRole('textbox').fill(address)
      for (const size of screenSizes) await expectFits(page, size)
      await page.getByRole('button', { name: send }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
      const code = page.locator('input[name=kod]')
      await expect(code).toHaveAttribute('inputmode', 'numeric')
      await expect(code).toHaveAttribute('autocomplete', 'one-time-code')
      await page.getByLabel(password, { exact: true }).fill('sedef-masa')
      await code.fill('000000')
      await page.getByRole('button', { name: finish }).click()
      await expect(code).toHaveAccessibleDescription(wrong)
      for (const size of screenSizes) await expectLayout(page, size)
      await code.fill('123456')
      await page.getByRole('button', { name: finish }).click()
      await expect(page.getByRole('status')).toHaveText('Giriş tamam')
    })

    test('şifre hatası her boyutta okunur, doğru şifre girişi bitirir', async ({ page }) => {
      await page.goto('/onizleme/giris')
      await page.getByRole('textbox').first().fill('ayse.yilmaz@example.com')
      const secret = page.getByLabel(password, { exact: true })
      await secret.fill('yanlis')
      await page.getByRole('button', { name: enter, exact: true }).click()
      await expect(secret).toHaveAccessibleDescription(refused)
      for (const size of screenSizes) await expectReachable(page, size)
      await secret.fill('sedef-masa')
      await page.getByRole('button', { name: enter, exact: true }).click()
      await expect(page.getByRole('status')).toHaveText('Giriş tamam')
    })
  })
}

test.describe('dil değişimi', () => {
  test.use({ locale: 'tr-TR' })

  test('yazılan e-postayı ve görünen hatayı korur', async ({ page }) => {
    await page.goto('/onizleme/giris')
    await page.getByRole('button', { name: 'Giriş yap' }).click()
    const email = page.locator('input[name=email]')
    await expect(email).toBeFocused()
    await expect(email).toHaveAccessibleDescription('E-posta adresini yaz.')

    await email.fill('ışıl@')
    await page.getByRole('button', { name: 'Giriş yap' }).click()
    await chooseLanguage(page, 'Русский')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Садитесь за доску')
    await expect(email).toHaveValue('ışıl@')
    await expect(email).toHaveAccessibleName('Ваша электронная почта')
    await expect(email).toHaveAccessibleDescription(/Похоже, адрес неполный/)

    await email.fill('deneme@example.com')
    await expect(email).toHaveAttribute('aria-invalid', 'false')
    await chooseLanguage(page, 'Türkçe')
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

test.describe('kurallar ve paylaşım', () => {
  test.use({ locale: 'ru-RU' })

  test('kısa kurallar lobiden açılır, her boyutta okunur ve odağı geri verir', async ({ page }) => {
    await page.goto('/onizleme/lobi')
    const open = page.getByRole('button', { name: 'Как играть?' })
    for (const size of screenSizes) {
      await page.setViewportSize(size)
      await open.click()
      const rules = page.getByRole('dialog', { name: 'Как играть?' })
      await expect(rules.getByRole('listitem')).toHaveCount(9)
      await expect(rules).toBeInViewport({ ratio: 1 })
      expect(await rules.evaluate(box => box.scrollWidth - box.clientWidth)).toBe(0)
      // Metin baştan açılır, başlık ve kapatma düğmesi kaydırmadan görünür.
      const close = rules.getByRole('button', { name: 'Закрыть' })
      for (const part of [rules.getByRole('heading').first(), rules.getByRole('listitem').first(), close]) await expect(part).toBeInViewport({ ratio: 1 })
      await rules.getByRole('listitem').last().scrollIntoViewIfNeeded()
      await expect(rules.getByRole('listitem').last()).toBeInViewport({ ratio: 1 })
      await close.click()
      await expect(open).toBeFocused()
    }
  })

  test('paylaşım bağlantıyı ve kodu verir, kapatılan pencere hata sayılmaz, açılamayan paylaşım kopyalar', async ({ page }) => {
    await page.addInitScript(() => {
      const log: unknown[] = []
      const errors = [null, 'AbortError', 'NotAllowedError']
      Object.assign(window, { paylasim: log })
      Object.defineProperty(navigator, 'share', {
        value: async (data: unknown) => {
          log.push(data)
          const name = errors[log.length - 1]
          if (name) throw new DOMException('', name)
        },
      })
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { log.push(text) } } })
    })
    await page.goto('/onizleme/lobi?ekran=oda')
    const share = page.getByRole('button', { name: 'Поделиться' })
    const copied = page.getByText('Ссылка на приглашение скопирована.')
    const link = `${new URL(page.url()).origin}/davet#K7MX3PAT`
    const shared = { text: expect.stringContaining('K7MX 3PAT'), url: link }
    const log = () => page.evaluate(() => (window as unknown as { paylasim: unknown[] }).paylasim)
    await share.click()
    await share.click()
    expect(await log()).toEqual([shared, shared])
    await expect(copied).toHaveCount(0)
    await share.click()
    await expect(copied).toBeVisible()
    expect(await log()).toEqual([shared, shared, shared, link])
  })
})
