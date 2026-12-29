import { expect, test } from '@playwright/test'
import { join, lastCode, mailsTo, newEmail, newName, signIn, texts } from './yardimci'

test.describe('Türkçe', () => {
  test.use({ locale: 'tr-TR' })

  test('yeni üye kodla girer, ad ve avatar seçer, dönünce aynı profile gelir', async ({ page, browser }) => {
    const [email, name] = [newEmail(), newName('Ali ')]
    await signIn(page, email)
    await expect(page.getByRole('heading', { name: 'Masada kim olacaksın?' })).toBeVisible()
    await page.getByRole('radio', { name: 'Şapkalı leylek' }).check()
    await page.getByLabel('Takma ad').fill('Al')
    await page.getByRole('button', { name: 'Devam et' }).click()
    await expect(page.getByLabel('Takma ad')).toHaveAccessibleDescription('Ad en az 3 karakter olmalı.')
    await page.getByLabel('Takma ad').fill(`  ${name} `)
    await page.getByRole('button', { name: 'Devam et' }).click()
    const profile = page.getByRole('button', { name: `${name}, profilini aç` })
    await expect(profile).toBeVisible()
    await expect(profile.locator('img')).toHaveAttribute('src', '/avatars/leylek.svg')

    // Aynı kişi başka cihazda.
    const other = await browser.newContext({ locale: 'tr-TR' })
    const second = await other.newPage()
    await second.goto('/')
    await second.getByLabel('E-posta adresin').fill(email.toUpperCase())
    await second.getByRole('button', { name: 'Kodu gönder' }).click()
    await expect(second.getByRole('alert').first()).toHaveText('Çok sık denendi. 1 dakika sonra tekrar dene.')
    await other.close()

    await page.reload()
    await expect(profile).toBeVisible()
    expect(await page.content()).not.toContain(email)
  })

  test('yanlış kod, yapıştırma, adres düzeltme ve sekmenin yeniden açılması', async ({ page }) => {
    const email = newEmail()
    await page.goto('/')
    await page.getByLabel('E-posta adresin').fill('yanlis-' + email)
    await page.getByRole('button', { name: 'Kodu gönder' }).click()
    await page.getByRole('button', { name: 'Adresi düzelt' }).click()
    await expect(page.getByLabel('E-posta adresin')).toHaveValue('yanlis-' + email)
    await page.getByLabel('E-posta adresin').fill(email)
    await page.getByRole('button', { name: 'Kodu gönder' }).click()

    const code = page.getByLabel('Giriş kodu')
    await expect(code).toHaveAttribute('autocomplete', 'one-time-code')
    await expect(code).toHaveAttribute('inputmode', 'numeric')
    await expect(page.getByText(email)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Yeni kod · 0:\d\d$/ })).toBeDisabled()
    await expect(page.getByRole('timer')).toHaveText(/^Kod [45]:\d\d daha geçerli\.$/)

    const right = lastCode(email)
    await code.fill(right === '000000' ? '111111' : '000000')
    await page.getByRole('button', { name: 'Giriş yap', exact: true }).click()
    await expect(page.getByText('Bu kod geçerli değil.')).toBeVisible()
    await expect(code).toBeFocused()

    // Posta uygulamasına geçince sekme kapanabilir, kod adımı kalmalıdır.
    await page.reload()
    await code.fill(` ${right.slice(0, 3)}-${right.slice(3)} `)
    await expect(code).toHaveValue(right)
    await page.getByRole('button', { name: 'Giriş yap', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Masada kim olacaksın?' })).toBeVisible()
    // Adres ve kod adımı silinir. Yalnız girişin yeni bittiği işareti kalır, onu da lobi siler.
    expect(await page.evaluate(() => ({ ...sessionStorage }))).toEqual({ 'sedef-giris-bitti': '1' })
    await page.getByLabel('Takma ad').fill(newName('Can '))
    await page.getByRole('button', { name: 'Devam et' }).click()
    await expect(page.getByRole('heading', { name: 'Masa hazır' })).toBeVisible()
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  })

  test('profil düzenlenir, alınmış ad reddedilir, çıkış oturumu kapatır', async ({ page, browser }) => {
    const taken = newName('Kaptan')
    const other = await browser.newContext({ locale: 'tr-TR' })
    await join(await other.newPage(), newEmail(), taken)
    await other.close()

    const name = newName('Usta ')
    await join(page, newEmail(), name)
    await page.getByRole('button', { name: `${name}, profilini aç` }).click()
    await expect(page.getByLabel('Takma ad')).toHaveValue(name)
    await page.getByLabel('Takma ad').fill(taken.toUpperCase())
    await page.getByRole('button', { name: 'Kaydet' }).click()
    await expect(page.getByLabel('Takma ad')).toHaveAccessibleDescription('Bu ad veya çok benzeri alınmış. Başka bir ad dene.')

    await page.getByLabel('Takma ad').fill(name)
    await page.getByRole('radio', { name: 'Kasketli usta' }).check()
    await page.getByRole('button', { name: 'Ses ayarları' }).click()
    await expect(page.getByRole('dialog', { name: 'Ses ayarları' })).toBeVisible()
    await page.getByRole('button', { name: 'Kapat' }).click()
    await page.getByRole('button', { name: 'Kaydet' }).click()
    await expect(page.getByRole('button', { name: `${name}, profilini aç` }).locator('img')).toHaveAttribute('src', '/avatars/usta.svg')

    await page.getByRole('button', { name: `${name}, profilini aç` }).click()
    await page.getByRole('button', { name: 'Çıkış yap' }).click()
    await expect(page.getByLabel('E-posta adresin')).toBeVisible()
    await page.goto('/profil')
    await expect(page.getByLabel('E-posta adresin')).toBeVisible()
    expect((await page.context().cookies()).map(cookie => cookie.name).filter(cookie => cookie.includes('session'))).toEqual([])
  })
})

test.describe('Rusça', () => {
  test.use({ locale: 'ru-RU' })

  test('e-posta ve akış Rusçadır, dil profile yazılır ve yeni cihazda gelir', async ({ page, browser }) => {
    const [email, name] = [newEmail(), 'Щука ' + [...newName('')].map(letter => 'бгджлпфц'['abcdefgh'.indexOf(letter)]).join('')]
    await join(page, email, name, texts.ru)
    const [mail] = mailsTo(email)
    expect(mail!.headers).toMatch(/^From: Sedef <sedef@example\.test>$/m)
    expect(mail!.subject).toMatch(/^\d{6} — код для входа в Sedef$/)
    expect(mail!.html).toContain('Код действует 5 минут')
    await expect(page.getByRole('button', { name: `${name}, открыть профиль` })).toBeVisible()

    // Türkçe tarayıcıda aynı oturum, dil seçimi yokken profil diliyle açılır.
    const other = await browser.newContext({ locale: 'tr-TR', storageState: { cookies: await page.context().cookies(), origins: [] } })
    const second = await other.newPage()
    await second.goto('/')
    await expect(second.locator('html')).toHaveAttribute('lang', 'ru')
    await second.getByRole('button', { name: 'Türkçe' }).click()
    const synced = second.waitForResponse(response => response.url().endsWith('/api/oturum') && response.ok())
    await second.reload()
    await synced
    await expect(second.locator('html')).toHaveAttribute('lang', 'tr')
    await other.close()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
  })
})

test('oturum çerezi betikten okunmaz, hazır hesap uçları ve başka kök kapalıdır', async ({ page, request, baseURL }) => {
  await signIn(page, newEmail(), texts.tr)
  await expect(page.getByLabel('Takma ad')).toBeVisible()
  const session = (await page.context().cookies()).find(cookie => cookie.name.includes('session'))!
  expect(session).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' })
  expect(await page.evaluate(() => document.cookie)).not.toContain('session')

  for (const path of ['update-user', 'change-email', 'delete-user', 'list-sessions', 'get-session', 'sign-up/email', 'sign-in/email', 'sign-in/email-otp', 'email-otp/send-verification-otp']) {
    for (const send of [request.get, request.post]) expect((await send.call(request, '/api/auth/' + path)).status(), path).toBe(404)
  }
  for (const origin of ['https://kotu.test', undefined]) {
    const response = await page.request.put('/api/profil', { data: { ad: 'Kacak', avatar: 'tilki', dil: 'tr' }, headers: origin ? { origin } : {} })
    expect(response.status()).toBe(403)
  }
  const image = await page.request.put('/api/profil', { data: { ad: 'Kacak', avatar: 'https://kotu.test/a.png', dil: 'tr' }, headers: { origin: baseURL! } })
  expect([image.status(), await image.json()]).toEqual([400, { hata: 'avatarSec' }])
  expect(image.headers()['cache-control']).toBe('no-store')
})
