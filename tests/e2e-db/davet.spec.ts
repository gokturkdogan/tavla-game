import { expect, test, type Page } from '@playwright/test'
import { parseCode } from '@/room-code'
import { getDatabase } from '@/server/db/client'
import { wallets } from '@/server/db/schema'
import { newPair, readMatch, seatedAt } from './masa'
import { join, newEmail, newName, texts } from './yardimci'

test.describe.configure({ timeout: 90_000 })
test.use({ locale: 'tr-TR' })

async function openRoom(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Arkadaşınla oyna' }).click()
  await page.getByRole('button', { name: 'Davet oluştur' }).click()
  await expect(page.getByRole('heading', { name: 'Arkadaşını çağır' })).toBeVisible()
  const code = parseCode(await page.getByText(/^[A-Z0-9]{4} [A-Z0-9]{4}$/).innerText())
  expect(code).not.toBeNull()
  return code!
}

test('girişsiz arkadaş bağlantıyla gelir, üye olunca davete döner, kod hiçbir adrese düşmez', async ({ page: owner, browser }) => {
  await join(owner, newEmail(), newName('Ece '))
  const code = await openRoom(owner)
  await owner.reload()
  await expect(owner.getByText(`${code.slice(0, 4)} ${code.slice(4)}`)).toBeVisible()

  const friend = await (await browser.newContext({ locale: 'ru-RU' })).newPage()
  const leaks: string[] = []
  friend.on('request', request => {
    const { referer = '' } = request.headers()
    if (request.url().includes(code) || referer.includes(code)) leaks.push(request.url())
  })
  await join(friend, newEmail(), newName('Нина '), texts.ru, `/davet#${code}`)
  await expect(friend.getByRole('heading', { name: 'Вас зовут за доску' })).toBeVisible()
  await expect(friend.getByText(`${code.slice(0, 4)} ${code.slice(4)}`)).toBeVisible()
  expect(new URL(friend.url()).pathname + new URL(friend.url()).hash).toBe('/davet')
  // Bağlantıyı açmak maçı başlatmaz.
  await expect(owner.getByRole('heading', { name: 'Arkadaşını çağır' })).toBeVisible()

  await friend.getByRole('button', { name: 'Сесть за доску' }).click()
  const [id, same] = await Promise.all([seatedAt(friend), seatedAt(owner)])
  expect(same).toBe(id)
  expect(leaks).toEqual([])

  // Üçüncü kişi aynı kodu elle yazar, sonra aynı bağlantıyı açar.
  const third = await (await browser.newContext({ locale: 'tr-TR' })).newPage()
  await join(third, newEmail(), newName('Kaan '))
  await third.getByRole('button', { name: 'Arkadaşınla oyna' }).click()
  const field = third.getByLabel('Davet kodu')
  await field.fill('ABC')
  await third.getByRole('button', { name: 'Katıl' }).click()
  await expect(field).toHaveAccessibleDescription('Davet kodu 8 harf ve rakamdan oluşur.')
  await field.fill(`${code.slice(0, 4).toLowerCase()} ${code.slice(4)}`)
  await third.getByRole('button', { name: 'Katıl' }).click()
  await expect(field).toHaveAccessibleDescription('Bu masa dolmuş. Arkadaşından yeni davet iste.')
  await third.goto('/')
  await third.goto(`/davet#${code}`)
  await third.getByRole('button', { name: 'Masaya otur' }).click()
  await expect(third.getByLabel('Davet kodu')).toHaveAccessibleDescription('Bu masa dolmuş. Arkadaşından yeni davet iste.')

  // Maçın adresini bilmek de yetmez.
  await third.goto(`/mac/${id}`)
  await expect(third.getByRole('heading', { name: 'Masa hazır' })).toBeVisible()
  expect((await readMatch(friend, id)).match.ending).toBeNull()
  await Promise.all([friend.context().close(), third.context().close()])
})

test('sahibi kendi davetine oturamaz, iptal edilen davet kapanır, bağlantı kopyalanır', async ({ page: owner, browser, baseURL }) => {
  await join(owner, newEmail(), newName('Ece '))
  // Paylaşım penceresi olmayan tarayıcıda kopyalama ana eylemdir.
  await owner.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { document.documentElement.dataset.pano = text } } })
  })
  await owner.reload()
  const code = await openRoom(owner)
  await owner.getByRole('button', { name: 'Bağlantıyı kopyala' }).click()
  await expect(owner.getByText('Davet bağlantısı kopyalandı.')).toBeVisible()
  expect(await owner.locator('html').getAttribute('data-pano')).toBe(`${baseURL}/davet#${code}`)

  await owner.evaluate(code => { window.location.hash = code }, code)
  await owner.getByRole('button', { name: 'Masaya otur' }).click()
  await expect(owner.getByRole('alert').filter({ hasText: 'Bu senin davetin.' })).toBeVisible()
  await expect(owner.getByRole('heading', { name: 'Arkadaşını çağır' })).toBeVisible()
  await owner.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(owner.getByRole('heading', { name: 'Arkadaşınla oyna' })).toBeVisible()

  const friend = await (await browser.newContext({ locale: 'tr-TR' })).newPage()
  await join(friend, newEmail(), newName('Naz '), texts.tr, `/davet#${code}`)
  await friend.getByRole('button', { name: 'Masaya otur' }).click()
  await expect(friend.getByLabel('Davet kodu')).toHaveAccessibleDescription('Bu davetin süresi dolmuş veya davet iptal edilmiş.')
  await friend.context().close()
})

test('sıralamadaki oyuncu ve arkadaş maça davet edilir, ret lobiye döndürür, kabul ikisini aynı masaya oturtur', async ({ page: ali, browser }) => {
  const vera = await (await browser.newContext({ locale: 'ru-RU' })).newPage()
  const [a, v] = await newPair(ali, vera)
  // Sıralamaya yalnız puanı olan girer.
  await getDatabase().insert(wallets).values({ userId: v.id, points: 1_000_000 })
    .onConflictDoUpdate({ target: wallets.userId, set: { points: 1_000_000 } })

  // Ali, tanımadığı Vera'nın profilini sıralamadan açar. Kutuda yalnız Vera vardır.
  await ali.goto('/profil?bolum=siralama')
  await ali.getByRole('button', { name: `Profili aç, ${v.name}` }).click()
  const profile = ali.getByRole('dialog', { name: 'Oyuncu profili' })
  await expect(profile.getByRole('heading', { level: 3 })).toHaveText(v.name)
  await expect(profile).toContainText('1.000.000 puan')
  await expect(profile).not.toContainText(a.name)
  await profile.getByRole('button', { name: 'Arkadaş ekle' }).click()
  await expect(profile.getByRole('button', { name: 'İstek gönderildi' })).toBeDisabled()
  await profile.getByRole('button', { name: 'Maça davet et' }).click()
  await expect(ali.getByRole('heading', { name: 'Davet gönderildi' })).toBeVisible()
  await expect(ali.getByText(`${v.name} kabul edince oyun hemen başlar.`)).toBeVisible()

  // Vera lobide görür ve reddeder. Ali nedenini okuyup lobiye döner.
  await vera.goto('/')
  const invite = vera.getByRole('complementary', { name: 'Приглашение в игру' })
  await expect(invite.getByRole('alert')).toHaveText(`${a.name} зовёт вас сыграть партию.`)
  await invite.getByRole('button', { name: `Отклонить, ${a.name}` }).click()
  await expect(invite).toHaveCount(0)
  await expect(ali.getByRole('heading', { name: texts.tr.lobby })).toBeVisible({ timeout: 15_000 })
  await expect(ali.getByText('Davetin kabul edilmedi. Başka birini davet edebilir veya hemen oynayabilirsin.')).toBeVisible()

  // Vera isteği kabul eder, bu kez o arkadaş listesinden davet eder.
  await vera.goto('/profil?bolum=arkadaslar')
  await vera.getByRole('button', { name: `Принять, ${a.name}` }).click()
  await vera.getByRole('button', { name: `Пригласить, ${a.name}` }).click()
  await expect(vera.getByRole('heading', { name: 'Приглашение отправлено' })).toBeVisible()
  await ali.goto('/')
  await ali.getByRole('complementary', { name: 'Maç daveti' }).getByRole('button', { name: `Kabul et, ${v.name}` }).click()
  const [id, same] = await Promise.all([seatedAt(ali), seatedAt(vera)])
  expect(same).toBe(id)
  expect((await readMatch(ali, id)).match.ending).toBeNull()

  // Masada rakibin avatarı yalnız rakibi açar.
  await ali.getByRole('button', { name: `Profili aç, ${v.name}` }).click()
  await expect(profile.getByRole('heading', { level: 3 })).toHaveText(v.name)
  await expect(profile.getByRole('button', { name: 'Arkadaşsınız' })).toBeDisabled()
  await expect(profile).not.toContainText(a.name)
  await expect(profile.getByRole('button', { name: 'Maça davet et' })).toHaveCount(0)
  await vera.context().close()
})
