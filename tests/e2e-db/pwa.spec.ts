import { expect, test, type Page } from '@playwright/test'
import { cacheContents, expectOnlyPublicFiles, workerReady } from '../onbellek'
import { phoneSizes, settingsButton } from '../e2e/yardimci'
import { openProxy } from '../vekil'
import { expectSynced, newPair, readMatch, resign, seatAt, seatedAt, table } from './masa'
import { join, newEmail, newName, texts } from './yardimci'

test.describe.configure({ timeout: 120_000 })
test.use({ locale: 'tr-TR', actionTimeout: 15_000 })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const tabStores = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('sedef-')).sort())
const opening = [{ type: 'opening', dice: { A: 3, B: 1 } }] as const
const update = 'Yeni sürüm hazır'

test('hesap, oda ve profil gezilince önbellekte yalnız genel dosyalar durur, çıkış önceki oyuncudan iz bırakmaz', async ({ page }) => {
  const [email, name] = [newEmail(), newName('Işıl ')]
  await join(page, email, name)
  await workerReady(page)
  await page.reload()
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  // İkinci sekme odada bekler, oda kodunu kendi deposunda tutar.
  const waiting = await page.context().newPage()
  await waiting.goto('/')
  await button(waiting, 'Arkadaşınla oyna').click()
  await button(waiting, 'Davet oluştur').click()
  await expect.poll(() => tabStores(waiting)).toContain('sedef-oda')

  await page.getByRole('button', { name: `${name}, profilini aç` }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Profilim' })).toBeVisible()
  await settingsButton(page).click()
  await expect(page.getByLabel('Takma ad')).toHaveValue(name)
  await page.reload()
  await settingsButton(page).click()
  await expect(page.getByLabel('Takma ad')).toHaveValue(name)
  await expectOnlyPublicFiles(page)

  await page.evaluate(() => sessionStorage.setItem('sedef-komut', '{"id":"eski"}'))
  await button(page, 'Çıkış yap').click()
  await expect(page.getByLabel(texts.tr.email)).toBeVisible()
  expect(await tabStores(page)).toEqual([])
  for (const move of ['goBack', 'goForward'] as const) {
    await page[move]()
    await expect(page.getByLabel(texts.tr.email)).toBeVisible()
    await expect(page.locator('body')).not.toContainText(name)
  }
  await expect(page.locator('body')).not.toContainText(email)

  // Öteki sekme oturumun kapandığını ilk yanıtta anlar ve odasını bırakır.
  await expect(waiting.getByText('Oturumun kapandı.')).toBeVisible({ timeout: 20_000 })
  expect(await tabStores(waiting)).toEqual(['sedef-oturum-bitti'])
  await expect(waiting.locator('body')).not.toContainText(name)
  await expectOnlyPublicFiles(page)
})

test('süren maçta ağ gidince tahta kilitlenir, yenilenen ekran özel veri göstermez, ağ dönünce sunucunun son hâli gelir', async ({ page: ali, browser, baseURL }) => {
  const vekil = await openProxy(baseURL!)
  const vera = await (await browser.newContext({ locale: 'ru-RU', reducedMotion: 'reduce' })).newPage()
  const people = await newPair(ali, vera)
  const id = await seatAt([ali, vera], people, opening)
  // Oturum çerezi bilgisayar adına bağlıdır, vekilin kapısında da geçerlidir.
  await ali.goto(`${vekil.address}/mac/${id}`)
  await expectSynced(id, [ali, vera], 30_000)
  await workerReady(ali)
  await ali.reload()
  await expect(ali.getByText('Büyük zar senin, sen başla')).toBeVisible({ timeout: 20_000 })

  vekil.cut()
  await expect(ali.getByText('Bağlantı koptu, yeniden bağlanılıyor…')).toBeVisible({ timeout: 30_000 })
  await expect(button(ali, table.tr.confirm)).toBeDisabled()
  await expect(ali.getByText(people[1].name)).toBeVisible()
  const sent = vekil.requests.length

  await ali.reload()
  await expect(ali.locator('h1:visible')).toHaveText('Bağlantı yok')
  for (const { name, email } of people) {
    await expect(ali.locator('body')).not.toContainText(name)
    await expect(ali.locator('body')).not.toContainText(email)
  }
  // Rakip bu sırada ilerler: maç, ağ gelmeden bilinemeyecek bir sonla biter.
  await resign(vera, id)
  expect(vekil.requests.length).toBe(sent)
  vekil.restore()
  await ali.getByRole('button', { name: 'Tekrar dene' }).click()
  await expect(ali.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 20_000 })
  expect(vekil.requests.slice(sent).filter(request => request.startsWith('POST') && !request.endsWith('/api/oturum'))).toEqual([])
  await expectOnlyPublicFiles(ali)
  await vera.context().close()
  await vekil.close()
})

test('yeni sürüm süren maçı bölmez, maç bitince önerilir ve yenilenince aynı masaya dönülür', async ({ page: ali, browser, baseURL }) => {
  const vekil = await openProxy(baseURL!)
  const vera = await (await browser.newContext({ locale: 'ru-RU', reducedMotion: 'reduce' })).newPage()
  const id = await seatAt([ali, vera], await newPair(ali, vera), opening)
  await ali.goto(`${vekil.address}/mac/${id}`)
  await workerReady(ali)
  await ali.reload()
  await expectSynced(id, [ali, vera], 30_000)
  const [old] = Object.keys(await cacheContents(ali))
  await ali.evaluate(() => { (window as { ayni?: true }).ayni = true })

  vekil.publish('sonraki')
  await ali.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update() })
  await expect.poll(async () => Object.keys(await cacheContents(ali)).sort()).toEqual([old, 'sedef-sonraki'].sort())
  // Bekleyen sürüm sayfaya bildirilmiştir ama el sürerken hiçbir şey değişmez.
  await ali.waitForTimeout(1_500)
  await expect(ali.getByText(update)).toHaveCount(0)
  expect(await ali.evaluate(async () => [(window as { ayni?: true }).ayni, (await navigator.serviceWorker.getRegistration())!.waiting !== null])).toEqual([true, true])

  await resign(vera, id)
  await expect(ali.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 20_000 })
  await expect(ali.getByText(update)).toBeVisible()
  const { width, height } = ali.viewportSize()!
  for (const size of [...phoneSizes, { width, height }]) {
    await ali.setViewportSize(size)
    const [strip, panel] = [(await ali.locator('aside').boundingBox())!, (await ali.locator('main section').boundingBox())!]
    const apart = strip.y + strip.height <= panel.y || strip.x + strip.width <= panel.x
    expect(apart && strip.x >= 0 && strip.y + strip.height <= size.height, `${size.width}×${size.height}`).toBe(true)
    await expect(button(ali, table.tr.lobby)).toBeInViewport({ ratio: 1 })
  }
  const reloaded = ali.waitForEvent('load')
  await button(ali, 'Yenile').click()
  await reloaded
  await seatedAt(ali)
  await expect(ali.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 20_000 })
  await expect.poll(async () => Object.keys(await cacheContents(ali))).toEqual(['sedef-sonraki'])
  await expect(ali.getByText(update)).toHaveCount(0)
  await vera.context().close()
  await vekil.close()
})

test('3D açamayan telefon aynı sunucu akışını sade tahtada oynar', async ({ page: ali, browser }) => {
  await ali.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  const vera = await (await browser.newContext({ locale: 'ru-RU', reducedMotion: 'reduce' })).newPage()
  const id = await seatAt([ali, vera], await newPair(ali, vera), opening)
  const board = ali.getByRole('group', { name: 'Tavla masası' })
  const cell = (name: string) => board.getByRole('button', { name, exact: true })
  await expect(ali.locator('canvas')).toHaveCount(0)
  await expect(vera.locator('canvas')).toHaveCount(1)

  await cell('8. hane, 3 beyaz').tap({ timeout: 15_000 })
  await cell('5. hane, boş').tap()
  await cell('6. hane, 5 beyaz').tap()
  await cell('5. hane, 1 beyaz').tap()
  await button(ali, table.tr.confirm).click()
  await expect.poll(async () => (await readMatch(ali, id)).match.state.phase).toBe('roll')
  const { state, revision } = await expectSynced(id, [ali, vera])
  expect([revision, state.phase, state.board.points[4]]).toEqual([(await readMatch(vera, id)).match.revision, 'roll', 2])
  await expect(cell('5. hane, 2 beyaz')).toBeVisible()

  // Rakibin hamlesi de sade tahtada görünür.
  await button(vera, table.ru.roll).click()
  await expect.poll(async () => (await readMatch(ali, id)).match.revision).toBeGreaterThan(revision)
  await expectSynced(id, [ali, vera])
  await vera.context().close()
})

test('geri tuşu maçı bitirmez, simgeden açılış oyuncuyu maçına döndürür', async ({ page: ali, browser }) => {
  const vera = await (await browser.newContext({ locale: 'ru-RU', reducedMotion: 'reduce' })).newPage()
  const id = await seatAt([ali, vera], await newPair(ali, vera), opening)
  await ali.goBack()
  await expect(button(ali, 'Maça dön')).toBeVisible()
  await ali.goForward()
  expect(await seatedAt(ali)).toBe(id)
  expect((await readMatch(ali, id)).match.ending).toBeNull()

  // Ana ekrandaki simge her zaman manifestteki adresi açar.
  const { start_url: start } = await (await ali.request.get('/manifest.webmanifest')).json() as { start_url: string }
  const launched = await ali.context().newPage()
  await launched.goto(start)
  await button(launched, 'Maça dön').click()
  expect(await seatedAt(launched)).toBe(id)
  await expectSynced(id, [launched, vera], 30_000)
  await vera.context().close()
})
