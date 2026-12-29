import { devices, expect, test, webkit, type Browser, type Page } from '@playwright/test'
import { and, eq, sql } from 'drizzle-orm'
import { getDatabase } from '@/server/db/client'
import { queueEntries, user } from '@/server/db/schema'
import { playTurn, readMatch, resign, seatedAt, table } from './masa'
import { join, newEmail, newName, texts } from './yardimci'

// Kuyruk ortaktır, testler sırayla koşar.
test.describe.configure({ mode: 'serial', timeout: 90_000 })
test.use({ locale: 'tr-TR' })

let iphone: Browser
test.beforeAll(async () => { iphone = await webkit.launch() })
test.afterAll(() => iphone.close())
const openIphone = async (baseURL: string | undefined) => (await iphone.newContext({ ...devices['iPhone 15'], baseURL, locale: 'ru-RU' })).newPage()

const search = (page: Page) => page.getByRole('button', { name: 'Hemen oyna' }).click()
const searchRu = (page: Page) => page.getByRole('button', { name: 'Быстрая игра' }).click()

test('iki telefon hızlı oyunda buluşur, birlikte oynar, rövanşa geçer ve lobiye döner', async ({ page: ali, baseURL }) => {
  const vera = await openIphone(baseURL)
  const names = [newName('Ali '), newName('Вера ')] as const
  await Promise.all([join(ali, newEmail(), names[0]), join(vera, newEmail(), names[1], texts.ru)])

  await search(ali)
  await expect(ali.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()
  await expect(ali.getByRole('timer')).toHaveText(/^Geçen süre 0:0[1-9]$/)
  await searchRu(vera)
  const [id, same] = await Promise.all([seatedAt(ali), seatedAt(vera)])
  expect(same).toBe(id)

  // Herkes kendi renginden bakar ve rakibinin adını görür.
  await expect(ali.getByText(names[1]).first()).toBeVisible()
  await expect(vera.getByText(names[0]).first()).toBeVisible()
  const { match } = await readMatch(ali, id)
  expect((await readMatch(vera, id)).match.seat).not.toBe(match.seat)
  if (!('player' in match.state)) throw new Error('Açılış atılmamış')
  const aliStarts = match.state.player === match.seat
  const [first, second] = aliStarts ? [ali, vera] : [vera, ali]
  const [t1, t2] = aliStarts ? [table.tr, table.ru] : [table.ru, table.tr]

  // Açan oynar, ikinci oyuncunun ekranı kendiliğinden ilerler ve zarı o atar.
  await playTurn(first, t1)
  await second.getByRole('button', { name: t2.roll, disabled: false }).click({ timeout: 15_000 })
  await expect.poll(async () => (await readMatch(first, id)).match.revision).toBeGreaterThanOrEqual(match.revision + 2)

  // Sayfası yenilenen veya lobiye dönen oyuncu maçını kaybetmez.
  await ali.goto('/')
  await expect(ali.getByRole('heading', { name: 'Maçın sürüyor' })).toBeVisible()
  await expect(ali.getByRole('button', { name: 'Hemen oyna' })).toHaveCount(0)
  await ali.getByRole('button', { name: 'Maça dön' }).click()
  expect(await seatedAt(ali)).toBe(id)

  await resign(vera, id)
  await expect(ali.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 15_000 })
  await expect(ali.getByText('Rakibin teslim oldu. Mars · Kısa maç, ödül yok')).toBeVisible()
  await expect(vera.getByRole('heading', { name: table.ru.lost })).toBeVisible({ timeout: 15_000 })

  await ali.getByRole('button', { name: 'Rövanş' }).click()
  await expect(ali.getByRole('button', { name: 'Yanıt bekleniyor…' })).toBeDisabled()
  await vera.getByRole('button', { name: 'Принять реванш' }).click({ timeout: 15_000 })
  const [next, nextToo] = await Promise.all([seatedAt(ali, id), seatedAt(vera, id)])
  expect(nextToo).toBe(next)
  expect((await readMatch(ali, next)).match.seat).not.toBe(match.seat)

  await resign(ali, next)
  await ali.getByRole('button', { name: table.tr.lobby }).click({ timeout: 15_000 })
  await expect(ali.getByRole('heading', { name: 'Masa hazır' })).toBeVisible()
  await expect(vera.getByRole('button', { name: 'Соперник ушёл' })).toBeDisabled({ timeout: 15_000 })
  await vera.getByRole('button', { name: table.ru.lobby }).click()
  await expect(vera.getByRole('heading', { name: 'Доска готова' })).toBeVisible()
  await vera.context().close()
})

test('bekleyen oyuncu vazgeçer, kaydı düşünce yeniden dener, kapanan uygulama eşleşmez', async ({ page, baseURL }) => {
  const email = newEmail()
  await join(page, email, newName('Can '))
  await search(page)
  await expect(page.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(page.getByRole('heading', { name: 'Masa hazır' })).toBeVisible()

  await search(page)
  await expect(page.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()
  const database = getDatabase()
  const [player] = await database.select({ id: user.id }).from(user).where(eq(user.email, email))
  const expire = () => database.update(queueEntries).set({ queuedAt: sql`now() - interval '1 minute'`, expiresAt: sql`now() - interval '1 second'` })
    .where(and(eq(queueEntries.userId, player!.id), eq(queueEntries.status, 'active')))
  await expire()
  await expect(page.getByRole('alert').filter({ hasText: 'Bekleme sona erdi.' })).toBeVisible()
  await search(page)
  await expect(page.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()

  // Uygulama kapanınca yenileme durur, süresi dolan kayıt sonraki oyuncuya verilmez.
  await page.close()
  await expire()
  const vera = await openIphone(baseURL)
  await join(vera, newEmail(), newName('Вера '), texts.ru)
  await searchRu(vera)
  await expect(vera.getByRole('heading', { name: 'Ищем соперника' })).toBeVisible()
  await expect(vera.getByRole('timer')).toHaveText(/0:0[3-9]$/)
  await vera.getByRole('button', { name: 'Отмена' }).click()
  await expect(vera.getByRole('heading', { name: 'Доска готова' })).toBeVisible()
  await vera.context().close()
})

test('rakip bulunduğu anda basılan Vazgeç maçı iptal etmez, masaya götürür', async ({ page, baseURL }) => {
  const vera = await openIphone(baseURL)
  await Promise.all([join(page, newEmail(), newName('Efe ')), join(vera, newEmail(), newName('Вера '), texts.ru)])
  await search(page)
  await expect(page.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()
  // Bekleyen ekran eşleşmeyi henüz duymadı.
  await page.route('**/api/lobby', route => (route.request().method() === 'GET' ? route.abort() : route.continue()))
  await searchRu(vera)
  const id = await seatedAt(vera)
  await expect(page.getByRole('heading', { name: 'Rakip aranıyor' })).toBeVisible()
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  expect(await seatedAt(page)).toBe(id)
  await vera.context().close()
})
