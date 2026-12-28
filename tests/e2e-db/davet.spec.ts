import { expect, test, type Page } from '@playwright/test'
import { parseCode } from '@/room-code'
import { readMatch, seatedAt } from './masa'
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
