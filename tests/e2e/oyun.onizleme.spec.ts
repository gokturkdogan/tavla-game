import { expect, test, type Page } from '@playwright/test'
import type { Spot } from '@/scene/layout'
import type { TableScene } from '@/scene/table-scene'

declare global {
  interface Window { masa?: TableScene | null }
}

const status = (page: Page) => page.getByRole('status')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const pips = (page: Page, color: 'Beyaz' | 'Siyah') => page.getByText(new RegExp(`^${color}\\d+ adım`))

async function open(page: Page, query: string) {
  await page.goto(`/onizleme/oyun?${query}`)
  await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
}
/** Zar atar ve zarların durmasını bekler. */
async function roll(page: Page) {
  await button(page, 'Zar at').click()
  await expect(status(page)).toContainText('geldi', { timeout: 10_000 })
}
const locate = (page: Page, spot: Spot) => page.evaluate(at => window.masa!.locate(at), spot)
async function tap(page: Page, spot: Spot) {
  const { x, y } = await locate(page, spot)
  await page.touchscreen.tap(x, y)
}
/** Parmakla sürükler. `end` verilmezse parmak havada kalır. */
async function drag(page: Page, from: Spot, to: { x: number; y: number }, end?: 'touchEnd' | 'touchCancel') {
  const cdp = await page.context().newCDPSession(page)
  const start = await locate(page, from)
  const send = (type: 'touchStart' | 'touchMove', x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y }] })
  await send('touchStart', start.x, start.y)
  for (const t of [0.25, 0.5, 0.75, 1]) await send('touchMove', start.x + (to.x - start.x) * t, start.y + (to.y - start.y) * t)
  if (end) await cdp.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
}
/** Sürüklenen pul parmağın 30 px üstünde durur, hedefin altına inilir. */
const under = async (page: Page, spot: Spot) => {
  const { x, y } = await locate(page, spot)
  return { x, y: y + 30 }
}

// Yazılım çizicili CI makinesinde kareler yavaştır.
test.describe.configure({ timeout: 90_000 })
test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true })

test('dokunarak oynanır, çift dokunuş ikinci karar vermez, geri alınır ve yalnız tam tur onaylanır', async ({ page }) => {
  await open(page, 'zar=31,64')
  await expect(status(page)).toHaveText('Büyük zar atan başlar')
  await roll(page)
  await expect(status(page)).toContainText('3 ve 1 geldi. Oynanacak pulu seç')
  await expect(button(page, 'Hamleyi onayla')).toBeDisabled()
  await expect(button(page, 'Geri al')).toBeDisabled()

  await tap(page, 8)
  await tap(page, 8)
  await expect(status(page)).toContainText('Gideceği yeri seç')
  await expect(page.getByRole('group', { name: 'Gidilebilecek yerler' }).getByRole('button')).toHaveText(['5. hane', '4. hane', '7. hane'])
  await tap(page, 5)
  await tap(page, 5)
  await expect(pips(page, 'Beyaz')).toHaveText('Beyaz164 adım')
  await expect(button(page, '3 zarı, 0 hak kaldı')).toBeDisabled()
  await expect(status(page)).toContainText('Oynanacak pulu seç')
  await expect(button(page, 'Hamleyi onayla')).toBeDisabled()

  await button(page, 'Geri al').click()
  await expect(pips(page, 'Beyaz')).toHaveText('Beyaz167 adım')
  await expect(button(page, 'Geri al')).toBeDisabled()

  await tap(page, 8)
  await button(page, '5. hane').click()
  await tap(page, 6)
  await tap(page, 5)
  await expect(status(page)).toContainText('Hamle hazır, onayla')
  await button(page, 'Hamleyi onayla').dblclick()
  await expect(status(page)).toContainText('Sıra siyahta')
  await expect(pips(page, 'Beyaz')).toHaveText('Beyaz163 adım')
  await page.waitForTimeout(500)
  await expect(button(page, 'Zar at')).toBeEnabled()
})

test('sürükleyip bırakır, yanlış yere bırakılan pul başlangıca döner', async ({ page }) => {
  await open(page, 'zar=31')
  await roll(page)
  await drag(page, 8, await under(page, 11), 'touchEnd')
  await expect(status(page)).toContainText('Oynanacak pulu seç')
  await expect(pips(page, 'Beyaz')).toHaveText('Beyaz167 adım')
  await expect(button(page, 'Geri al')).toBeDisabled()

  await drag(page, 8, await under(page, 5), 'touchEnd')
  await expect(pips(page, 'Beyaz')).toHaveText('Beyaz164 adım')
  // Fareyle de aynı yol çalışır.
  const [from, to] = [await locate(page, 6), await locate(page, 5)]
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await page.mouse.up()
  await expect(status(page)).toContainText('Hamle hazır, onayla')
})

for (const [name, interrupt] of Object.entries({
  pointercancel: (page: Page) => under(page, 5).then(to => drag(page, 8, to, 'touchCancel')),
  'yeniden boyutlandırma': async (page: Page) => {
    await drag(page, 8, await under(page, 5))
    await page.setViewportSize({ width: 700, height: 390 })
  },
  'sekme değişimi': async (page: Page) => {
    await drag(page, 8, await under(page, 5))
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    })
  },
})) {
  test(`${name} takılı seçim bırakmaz`, async ({ page }) => {
    await open(page, 'zar=31')
    await roll(page)
    await interrupt(page)
    await expect(status(page)).toContainText('Oynanacak pulu seç')
    await expect(pips(page, 'Beyaz')).toHaveText('Beyaz167 adım')
    if (name !== 'pointercancel') {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {})
      await expect(pips(page, 'Beyaz')).toHaveText('Beyaz167 adım')
    }
    // Pul yerinde ve yeniden oynanabilir.
    await page.waitForTimeout(400)
    await tap(page, 8)
    await button(page, '5. hane').click()
    await expect(pips(page, 'Beyaz')).toHaveText('Beyaz164 adım')
  })
}

test('bardaki pul kendiliğinden seçilir ve önce o girer', async ({ page }) => {
  await open(page, 'sahne=kirik&zar=31')
  await roll(page)
  await expect(status(page)).toContainText('Önce kırık pulu gir')
  await tap(page, 8)
  await expect(status(page)).toContainText('Önce kırık pulu gir')
  await tap(page, 22)
  await expect(status(page)).toContainText('Önce kırık pulu gir')
  await button(page, '24. hane').click()
  await expect(status(page)).toContainText('Hamle hazır, onayla')
})

test('oynanamayan zar pas geçer ve dokunuşla değişmez', async ({ page }) => {
  await open(page, 'sahne=kapali&zar=31,21')
  await roll(page)
  await expect(status(page)).toHaveText('3 ve 1 geldi. Beyaz oynayamadı, sıra siyahta')
  await tap(page, 'barA')
  await tap(page, 6)
  await expect(status(page)).toHaveText('3 ve 1 geldi. Beyaz oynayamadı, sıra siyahta')
  await expect(button(page, 'Hamleyi onayla')).toHaveCount(0)
  await roll(page)
  await expect(status(page)).toContainText('2 ve 1 geldi. Oynanacak pulu seç')
})

test('aynı yere iki yol varsa sorar, seçilen yol kırar', async ({ page }) => {
  await open(page, 'sahne=ikiyol&zar=31')
  await roll(page)
  await expect(pips(page, 'Siyah')).toHaveText('Siyah89 adım')
  await drag(page, 13, await under(page, 9), 'touchEnd')
  await expect(status(page)).toContainText('Nasıl oynansın?')
  await button(page, 'Vazgeç').click()
  await expect(status(page)).toContainText('Oynanacak pulu seç')
  await tap(page, 13)
  await tap(page, 9)
  await expect(button(page, 'Önce 1')).toBeVisible()
  await page.getByRole('button', { name: 'Önce 3' }).click()
  // Kırık pulun sayısı aynı satırdadır.
  await expect(pips(page, 'Siyah')).toHaveText('Siyah99 adım1')
  await expect(status(page)).toContainText('Hamle hazır, onayla')
})

test('zar seçilince yalnız o zarla oynananlar kalır', async ({ page }) => {
  await open(page, 'zar=31')
  await roll(page)
  await button(page, '1 zarı, 1 hak kaldı').click()
  await expect(button(page, '1 zarı, 1 hak kaldı')).toHaveAttribute('aria-pressed', 'true')
  await tap(page, 8)
  await expect(page.getByRole('group', { name: 'Gidilebilecek yerler' }).getByRole('button')).toHaveText(['7. hane', '4. hane'])
})

test('toplanan son pul eli bitirir, yeni el açılıştan başlar', async ({ page }) => {
  await open(page, 'sahne=son&zar=21')
  await roll(page)
  await tap(page, 2)
  await tap(page, 'offA')
  await tap(page, 1)
  await button(page, 'Topla').click()
  await button(page, 'Hamleyi onayla').click()
  await expect(page.getByRole('heading', { name: 'Beyaz kazandı' })).toBeVisible()
  await expect(status(page)).toContainText('Mars · 2 puan')
  await button(page, 'Tekrar oyna').click()
  await expect(status(page)).toHaveText('Büyük zar atan başlar')
  await expect(pips(page, 'Beyaz')).toHaveText('Beyaz167 adım')
})

test('sonuç gelmeden zar yüzü yazılmaz, durunca çizim durur', async ({ page }) => {
  await open(page, 'zar=52&gecikme=700')
  await button(page, 'Zar at').click()
  await expect(status(page)).toHaveText('Zarlar atılıyor…')
  await page.waitForTimeout(300)
  await expect(status(page)).toHaveText('Zarlar atılıyor…')
  await expect(page.getByRole('button', { name: /hak kaldı/ })).toHaveCount(0)
  await expect(status(page)).toContainText('5 ve 2 geldi', { timeout: 10_000 })
  await page.waitForTimeout(500)
  const frames = await page.evaluate(() => window.masa!.stats().frames)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => window.masa!.stats().frames)).toBe(frames)
})

test.describe('azaltılmış hareketle', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('açılıştan son pula kadar iki kişi oynar', async ({ page }) => {
    // Bu zarlarla ve hep aynı seçim kuralıyla el 23 atışta biter.
    await open(page, `zar=${['21', ...Array.from({ length: 6 }, () => ['66', '55', '66', '66', '62']).flat()].join()}`)
    const group = (name: string | RegExp) => page.getByRole('group', { name }).getByRole('button')
    const targets = group('Gidilebilecek yerler')
    const sources = group('Oynanabilir pullar')
    let turns = 0
    let last = ''
    while (await page.getByRole('heading', { name: /kazandı/ }).count() === 0) {
      expect(++turns, 'el bitmedi').toBeLessThan(30)
      const player = /siyahta/.test(await status(page).innerText()) ? 'B' : 'A'
      await roll(page)
      while (await group(/Oynanabilir pullar|Gidilebilecek yerler|Nasıl oynansın/).count() > 0) {
        // Beyaz pulu masaya dokunarak, siyah klavyeyle seçer.
        if (await sources.count() === 0) await group(/Gidilebilecek yerler|Nasıl oynansın/).first().click()
        else if (player === 'B') await sources.last().press('Enter')
        else {
          const [point] = /\d+/.exec(await sources.last().innerText())!
          // Aynı haneye 350 ms içinde ikinci dokunuş çift dokunuş sayılır.
          if (point === last) await page.waitForTimeout(360)
          last = point
          await tap(page, Number(point))
          await expect(targets.first()).toBeVisible()
        }
      }
      if (await button(page, 'Hamleyi onayla').count() > 0) await button(page, 'Hamleyi onayla').click()
      // Sonuç, son pul masaya inince yazılır.
      await expect(button(page, 'Zar at').or(button(page, 'Tekrar oyna'))).toBeEnabled()
    }
    await expect(page.getByRole('heading', { name: /kazandı/ })).toBeVisible()
    await expect(page.getByText(/^(Beyaz|Siyah)0 adım15$/)).toHaveCount(1)
  })
})
