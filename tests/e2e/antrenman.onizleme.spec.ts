import { expect, test, type Page } from '@playwright/test'

const status = (page: Page) => page.getByRole('status')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** Bilgisayar düşünür, zar atar ve oynar. Yazılım çizicide kareler yavaştır. */
const BOT_TURN = { timeout: 25_000 }

async function start(page: Page, query: string, level: string) {
  await page.goto(`/onizleme/antrenman?${query}`)
  await page.getByRole('group', { name: 'Zorluk seç' }).getByRole('button', { name: level, exact: true }).click()
  await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
  await expect(page.getByText(`Bilgisayar · ${level}`)).toBeVisible()
}

test.describe.configure({ timeout: 120_000 })
test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true })

test('bilgisayar sırası gelince kendi atar ve oynar, oyuncu onun yerine atamaz, sunucuya gidilmez', async ({ page }) => {
  const calls: string[] = []
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) calls.push(request.url()) })
  await start(page, 'zar=25,31,64', 'Zor')
  await expect(status(page)).toHaveText('Büyük zar atan başlar')
  await button(page, 'Zar at').click()
  await expect(status(page)).toContainText('Büyük zar rakibinde, o başlıyor', BOT_TURN)
  await expect(button(page, 'Zar at')).toBeDisabled()
  await expect(status(page)).toContainText('Sıra sende', BOT_TURN)
  await expect(page.getByText('160 adım')).toBeVisible()

  await button(page, 'Zar at').click()
  await expect(status(page)).toContainText('3 ve 1 geldi. Oynanacak pulu seç', BOT_TURN)
  for (const from of ['8. haneden oyna', '6. haneden oyna']) {
    await button(page, from).press('Enter')
    await button(page, '5. hane').click()
  }
  await button(page, 'Hamleyi onayla').click()
  // Bilgisayar 6-4 atar ve 150 adıma iner, oyuncu hiçbir şeye dokunmaz.
  await expect(page.getByText('150 adım')).toBeVisible(BOT_TURN)
  await expect(status(page)).toContainText('Sıra sende', BOT_TURN)
  await expect(button(page, 'Zar at')).toBeEnabled()
  expect(calls).toEqual([])
})

test('oyuncu oynayamazsa nedenini okur, bilgisayar kendiliğinden sürdürür', async ({ page }) => {
  await start(page, 'sahne=kapali&zar=31,21', 'Kolay')
  await button(page, 'Zar at').click()
  await expect(status(page)).toContainText('Giriş kapalı, giremedin', BOT_TURN)
  await expect(status(page)).toContainText('2 ve 1 geldi', BOT_TURN)
  await expect(status(page)).toContainText('Sıra sende', BOT_TURN)
})

test('biten elden sonra yeniden oynanır veya zorluk değişir, puan yazılmaz', async ({ page }) => {
  await start(page, 'sahne=son&zar=21', 'Orta')
  const finish = async () => {
    await button(page, 'Zar at').click()
    await expect(status(page)).toContainText('2 ve 1 geldi', BOT_TURN)
    for (const from of ['2. haneden oyna', '1. haneden oyna']) {
      await button(page, from).press('Enter')
      await button(page, 'Topla').click()
    }
    await button(page, 'Hamleyi onayla').click()
    await expect(page.getByRole('heading', { name: 'Kazandın' })).toBeVisible(BOT_TURN)
  }
  await finish()
  await expect(status(page)).not.toContainText('puan')
  await button(page, 'Tekrar oyna').click()
  await expect(status(page)).toHaveText('Büyük zar atan başlar')
  await expect(page.getByText('167 adım')).toHaveCount(2)

  await start(page, 'sahne=son&zar=21', 'Orta')
  await finish()
  await button(page, 'Zorluk değiştir').click()
  await expect(page.getByRole('heading', { name: 'Antrenman modu' })).toBeVisible()
})

test('menüde teslim yoktur, çıkınca antrenmanın biteceği yazar', async ({ page }) => {
  await start(page, '', 'Kolay')
  await button(page, 'Maç menüsü').click()
  await expect(button(page, 'Lobiye dön')).toHaveAccessibleDescription('Antrenman yarıda kalır, kaydedilmez.')
  await expect(button(page, 'Teslim ol')).toHaveCount(0)
})
