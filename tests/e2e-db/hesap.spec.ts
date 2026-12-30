import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { createLimiter } from '@/server/account/limits'
import { getDatabase } from '@/server/db/client'
import { user, wallets } from '@/server/db/schema'
import { itemPrices } from '@/shop'
import { chooseLanguage, settingsButton, settingsPanel } from '../e2e/yardimci'
import { join, lastCode, mailsTo, newEmail, newName, password, signIn, signUp, texts } from './yardimci'

test.describe('Türkçe', () => {
  test.use({ locale: 'tr-TR' })

  test('yeni üye kod ve şifreyle kaydolur, ad ve avatar seçer, başka cihazda yalnız şifreyle girer', async ({ page, browser }) => {
    const [email, name] = [newEmail(), newName('Ali ')]
    await signUp(page, email)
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
    const secret = second.getByLabel('Şifren', { exact: true })
    await expect(secret).toHaveAttribute('autocomplete', 'current-password')
    await second.getByLabel('E-posta adresin').fill(email.toUpperCase())
    await secret.fill('yanlış şifre')
    await second.getByRole('button', { name: 'Giriş yap', exact: true }).click()
    await expect(secret).toHaveAccessibleDescription('E-posta veya şifre yanlış. Şifren yoksa yenisini belirle.')
    await expect(secret).toBeFocused()
    await secret.fill(password)
    await expect(secret).toHaveAttribute('type', 'password')
    await second.getByRole('button', { name: 'Şifreyi göster' }).click()
    await expect(secret).toHaveAttribute('type', 'text')
    await second.getByRole('button', { name: 'Giriş yap', exact: true }).click()
    await expect(second.getByRole('button', { name: `${name}, profilini aç` })).toBeVisible()
    expect(mailsTo(email)).toHaveLength(1)
    await other.close()

    await page.reload()
    await expect(profile).toBeVisible()
    expect(await page.content()).not.toContain(email)
  })

  test('yanlış kod, yapıştırma, adres düzeltme ve sekmenin yeniden açılması', async ({ page }) => {
    const email = newEmail()
    await page.goto('/')
    await page.getByLabel('E-posta adresin').fill('yanlis-' + email)
    await page.getByRole('button', { name: 'Kayıt ol' }).click()
    await expect(page.getByLabel('E-posta adresin')).toHaveValue('yanlis-' + email)
    await page.getByRole('button', { name: 'Kodu gönder' }).click()
    await page.getByRole('button', { name: 'Adresi düzelt' }).click()
    await expect(page.getByLabel('E-posta adresin')).toHaveValue('yanlis-' + email)
    await page.getByLabel('E-posta adresin').fill(email)
    await page.getByRole('button', { name: 'Kodu gönder' }).click()

    const code = page.getByLabel('Onay kodu')
    await expect(code).toHaveAttribute('autocomplete', 'one-time-code')
    await expect(code).toHaveAttribute('inputmode', 'numeric')
    await expect(page.getByText(email)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Yeni kod · 0:\d\d$/ })).toBeDisabled()
    await expect(page.getByRole('timer')).toHaveText(/^Kod [45]:\d\d daha geçerli\.$/)

    const right = lastCode(email)
    const [secret, finish] = [page.getByLabel('Şifren', { exact: true }), page.getByRole('button', { name: 'Kaydı tamamla' })]
    await expect(secret).toHaveAttribute('autocomplete', 'new-password')
    await code.fill(right === '000000' ? '111111' : '000000')
    await secret.fill('kısa')
    await finish.click()
    await expect(secret).toHaveAccessibleDescription('Şifre en az 8 karakter olmalı.')
    await secret.fill(password)
    await finish.click()
    await expect(page.getByText('Bu kod geçerli değil.')).toBeVisible()
    await expect(code).toBeFocused()

    // Posta uygulamasına geçince sekme kapanabilir, kod adımı kalmalıdır. Şifre sekmede saklanmaz.
    await page.reload()
    await expect(secret).toHaveValue('')
    expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain(password)
    await code.fill(` ${right.slice(0, 3)}-${right.slice(3)} `)
    await expect(code).toHaveValue(right)
    await secret.fill(password)
    await finish.click()
    await expect(page.getByRole('heading', { name: 'Masada kim olacaksın?' })).toBeVisible()
    // Adres ve kod adımı silinir. Yalnız girişin yeni bittiği işareti kalır, onu da lobi siler.
    expect(await page.evaluate(() => ({ ...sessionStorage }))).toEqual({ 'sedef-giris-bitti': '1' })
    await page.getByLabel('Takma ad').fill(newName('Can '))
    await page.getByRole('button', { name: 'Devam et' }).click()
    await expect(page.getByRole('heading', { name: 'Masa hazır' })).toBeVisible()
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  })

  test('şifresini unutan oyuncu kodla yenisini belirler ve aynı hesaba döner', async ({ page, browser }) => {
    const [email, name] = [newEmail(), newName('Unutkan ')]
    await join(page, email, name)
    await settingsButton(page).click()
    await page.getByRole('button', { name: 'Çıkış yap' }).click()
    // Yeniden kod isteme beklemesi yalnız burada, testin sınırında atlanır.
    await createLimiter(getDatabase(), process.env.BETTER_AUTH_SECRET!).release({ name: 'kod-bekleme', max: 1, seconds: 60 }, email)
    await page.getByLabel('E-posta adresin').fill(email)
    await page.getByRole('button', { name: 'Şifremi unuttum' }).click()
    await page.getByRole('button', { name: 'Kodu gönder' }).click()
    // Kod alanı ancak yeni posta gittikten sonra açılır.
    await expect(page.getByLabel('Onay kodu')).toBeFocused()
    await page.getByLabel('Onay kodu').fill(lastCode(email))
    await page.getByLabel('Yeni şifre', { exact: true }).fill('bambaşka şifre')
    await page.getByRole('button', { name: 'Şifreyi kaydet' }).click()
    await expect(page.getByRole('button', { name: `${name}, profilini aç` })).toBeVisible()

    const other = await browser.newContext({ locale: 'tr-TR' })
    const second = await other.newPage()
    await second.goto('/')
    await signIn(second, email)
    await expect(second.getByLabel('Şifren', { exact: true })).toHaveAccessibleDescription(/^E-posta veya şifre yanlış/)
    await other.close()
  })

  test('profil düzenlenir, alınmış ad reddedilir, çıkış oturumu kapatır', async ({ page, browser }) => {
    const taken = newName('Kaptan')
    const other = await browser.newContext({ locale: 'tr-TR' })
    await join(await other.newPage(), newEmail(), taken)
    await other.close()

    const name = newName('Usta ')
    await join(page, newEmail(), name)
    await page.getByRole('button', { name: `${name}, profilini aç` }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Profilim' })).toBeVisible()
    await settingsButton(page).click()
    await expect(page.getByLabel('Takma ad')).toHaveValue(name)
    await page.getByLabel('Takma ad').fill(taken.toUpperCase())
    await page.getByRole('button', { name: 'Kaydet' }).click()
    await expect(page.getByLabel('Takma ad')).toHaveAccessibleDescription('Bu ad veya çok benzeri alınmış. Başka bir ad dene.')

    await page.getByLabel('Takma ad').fill(name)
    await page.getByRole('radio', { name: 'Kasketli usta' }).check()
    await page.getByRole('button', { name: 'Kaydet' }).click()
    // Kayıt paneli kapatır, oyuncu bulunduğu sayfada kalır.
    await expect(settingsPanel(page)).toBeHidden()
    await expect(page.getByRole('main').locator('img[src="/avatars/usta.svg"]').first()).toBeVisible()
    await page.getByRole('button', { name: 'Geri dön' }).click()
    await expect(page.getByRole('button', { name: `${name}, profilini aç` }).locator('img')).toHaveAttribute('src', '/avatars/usta.svg')

    // Lobideki panel de kaydeder, üst çubuk yeni avatarı hemen gösterir.
    await settingsButton(page).click()
    await page.getByRole('radio', { name: 'Atkılı tilki' }).check()
    await page.getByRole('button', { name: 'Kaydet' }).click()
    await expect(settingsPanel(page)).toBeHidden()
    await expect(page.getByRole('button', { name: `${name}, profilini aç` }).locator('img')).toHaveAttribute('src', '/avatars/tilki.svg')
    await settingsButton(page).click()
    await page.getByRole('button', { name: 'Çıkış yap' }).click()
    await expect(page.getByLabel('E-posta adresin')).toBeVisible()
    await page.goto('/profil')
    await expect(page.getByLabel('E-posta adresin')).toBeVisible()
    expect((await page.context().cookies()).map(cookie => cookie.name).filter(cookie => cookie.includes('session'))).toEqual([])
  })

  test('altınla alınan çerçeve ve pul takımı takılır, yenilenen sayfada durur, çıkarılınca kalkar', async ({ page }) => {
    const [email, name] = [newEmail(), newName('Usta ')]
    await join(page, email, name)
    const [{ id }] = await getDatabase().select({ id: user.id }).from(user).where(eq(user.email, email)) as [{ id: string }]
    await getDatabase().insert(wallets).values({ userId: id, gold: 600, points: 1_250 })
    await page.goto('/profil')
    const card = page.getByRole('region', { name: 'Birikimin' })
    await expect(card).toContainText('1.250')
    await page.getByRole('button', { name: `Neon halka, ${itemPrices['cerceve-neon']} altın` }).click()
    const box = page.getByRole('dialog', { name: 'Neon halka' })
    await box.getByRole('button', { name: /karşılığında al$/ }).click()
    await expect(box.getByRole('status')).toHaveText('Senin oldu ve takıldı.')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: `Gül oyma, ${itemPrices['pul-gul']} altın` }).click()
    const set = page.getByRole('dialog', { name: 'Gül oyma' })
    await set.getByRole('button', { name: /karşılığında al$/ }).click()
    await expect(set.getByRole('status')).toHaveText('Senin oldu ve takıldı.')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Neon halka, takılı' })).toBeVisible()
    await expect(card).toContainText(String(600 - itemPrices['cerceve-neon'] - itemPrices['pul-gul']))
    await page.getByRole('button', { name: 'Gül oyma, takılı' }).click()
    await set.getByRole('button', { name: 'Çıkar' }).click()
    await expect(set).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Gül oyma, senin' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Neon halka, takılı' })).toBeVisible()
    await page.getByRole('tab', { name: 'Sıralama' }).click()
    await expect(page.getByRole('tabpanel').getByRole('listitem').filter({ hasText: name })).toContainText('1.250')
    await page.goto('/')
    await expect(page.getByRole('button', { name: `${name}, profilini aç` }).locator('[data-cerceve="cerceve-neon"]')).toBeVisible()
  })
})

test.describe('Rusça', () => {
  test.use({ locale: 'ru-RU' })

  test('e-posta ve akış Rusçadır, dil profile yazılır ve yeni cihazda gelir', async ({ page, browser }) => {
    const [email, name] = [newEmail(), 'Щука ' + [...newName('')].map(letter => 'бгджлпфц'['abcdefgh'.indexOf(letter)]).join('')]
    await join(page, email, name, texts.ru)
    const [mail] = mailsTo(email)
    expect(mail!.headers).toMatch(/^From: Tavla <sedef@example\.test>$/m)
    expect(mail!.subject).toMatch(/^\d{6} — код подтверждения Tavla$/)
    expect(mail!.html).toContain('Код действует 5 минут')
    await expect(page.getByRole('button', { name: `${name}, открыть профиль` })).toBeVisible()

    // Türkçe tarayıcıda aynı oturum, dil seçimi yokken profil diliyle açılır.
    const other = await browser.newContext({ locale: 'tr-TR', storageState: { cookies: await page.context().cookies(), origins: [] } })
    const second = await other.newPage()
    await second.goto('/')
    await expect(second.locator('html')).toHaveAttribute('lang', 'ru')
    // Yeni cihazda günlük sandık kendiliğinden açılır.
    await second.getByRole('dialog', { name: 'Сундук дня' }).getByRole('button', { name: 'Закрыть' }).click()
    await chooseLanguage(second, 'Türkçe')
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
  await signUp(page, newEmail(), texts.tr)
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
