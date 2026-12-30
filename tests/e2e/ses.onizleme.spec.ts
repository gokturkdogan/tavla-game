import { expect, test, type Page } from '@playwright/test'
import { buildGraph } from '@/audio/sound'
import { recipes, soundNames, synthesize } from '@/audio/synth'

declare global {
  interface Window { sesKaydi: { contexts: AudioContext[]; seconds: number[] } }
}

// Tarif süreleri ayrı olduğundan çalan tamponun süresi sesin adını verir.
const nameOf = (seconds: number) => soundNames.find(name => Math.abs(recipes[name].seconds - seconds) < 0.005) ?? `bilinmeyen ${seconds}`
const heard = async (page: Page) => (await page.evaluate(() => window.sesKaydi.seconds)).map(nameOf)
const contexts = (page: Page) => page.evaluate(() => window.sesKaydi.contexts.map(({ state }) => state as string))
const status = (page: Page) => page.getByRole('status')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function open(page: Page, path: string) {
  await page.addInitScript(() => {
    window.sesKaydi = { contexts: [], seconds: [] }
    const Real = window.AudioContext
    window.AudioContext = class extends Real {
      constructor(options?: AudioContextOptions) {
        super(options)
        window.sesKaydi.contexts.push(this)
      }
    }
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args) {
      window.sesKaydi.seconds.push(this.buffer!.duration)
      start.apply(this, args)
    }
  })
  await page.goto(path)
  if (path.includes('oyun')) await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
}
async function roll(page: Page) {
  await button(page, 'Zar at').click()
  await expect(status(page)).toContainText('geldi', { timeout: 10_000 })
}
/** İki zar en çok dörder kez çarpar, yavaş çizicide birkaçı birleşir. Açılışı kazananın sırası da duyurulur. */
async function opened(page: Page): Promise<number> {
  await expect.poll(async () => (await heard(page)).at(-1)).toBe('sira')
  const names = await heard(page)
  expect(new Set(names.slice(0, -1))).toEqual(new Set(['zar']))
  expect(names.length - 1).toBeGreaterThanOrEqual(2)
  expect(names.length - 1).toBeLessThanOrEqual(8)
  return names.length
}
async function tap(page: Page, spot: number | 'offA') {
  const { x, y } = await page.evaluate(at => window.masa!.locate(at), spot)
  await page.touchscreen.tap(x, y)
}

test.describe.configure({ timeout: 90_000 })
test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true })

test('ilk dokunuşa kadar ses yok, her temas bir kez, onaylanan hamle yeniden çalmaz', async ({ page }) => {
  await open(page, '/onizleme/oyun?zar=31')
  await page.waitForTimeout(500)
  expect(await contexts(page)).toEqual([])
  await roll(page)
  await expect.poll(() => contexts(page)).toEqual(['running'])
  const before = await opened(page)

  await tap(page, 8)
  await tap(page, 5)
  const after = async () => (await heard(page)).slice(before)
  await expect.poll(after).toEqual(['pul'])
  await tap(page, 6)
  await button(page, '5. hane').click()
  await expect.poll(after).toEqual(['pul', 'pul'])
  await button(page, 'Hamleyi onayla').click()
  await expect(status(page)).toContainText('Sıra siyahta')
  await expect.poll(after).toEqual(['pul', 'pul', 'kabul', 'sira'])
  await page.waitForTimeout(700)
  expect(await after()).toEqual(['pul', 'pul', 'kabul', 'sira'])
})

test('arka planda bağlam durur, dönüşte kaçan ses çalmaz', async ({ page }) => {
  await open(page, '/onizleme/oyun?zar=31')
  await roll(page)
  const before = await opened(page)
  const setHidden = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await setHidden(true)
  await expect.poll(() => contexts(page)).toEqual(['suspended'])
  await tap(page, 8)
  await tap(page, 5)
  await expect(page.getByText(/^Beyaz164 adım$/)).toBeVisible()
  await page.waitForTimeout(500)
  await setHidden(false)
  await expect.poll(() => contexts(page)).toEqual(['running'])
  await page.waitForTimeout(300)
  expect(await heard(page)).toHaveLength(before)
  await button(page, 'Geri al').click()
  await expect.poll(async () => (await heard(page)).slice(before)).toEqual(['pul'])
})

test('sessiz mod kalıcıdır ve aynı bilgi ekranda kalır', async ({ page }) => {
  await open(page, '/onizleme/oyun?sahne=son&zar=21')
  await button(page, 'Ayarlar').click()
  const sheet = page.getByRole('dialog', { name: 'Ayarlar' })
  await sheet.getByRole('slider', { name: 'Efektler' }).press('ArrowLeft')
  await expect(sheet.getByText('%95')).toBeVisible()
  await sheet.getByRole('switch', { name: 'Sesler açık' }).uncheck()
  await expect(sheet.getByRole('slider', { name: 'Efektler' })).toBeDisabled()
  await button(page, 'Kapat').click()
  await expect(sheet).toBeHidden()

  await page.reload()
  await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
  await button(page, 'Ayarlar').click()
  await expect(sheet.getByRole('switch', { name: 'Sesler açık' })).not.toBeChecked()
  await button(page, 'Kapat').click()
  await expect(sheet).toBeHidden()
  await roll(page)
  await expect(status(page)).toContainText('2 ve 1 geldi')
  await tap(page, 2)
  await tap(page, 'offA')
  await tap(page, 1)
  await button(page, 'Topla').click()
  await button(page, 'Hamleyi onayla').click()
  await expect(page.getByRole('heading', { name: 'Beyaz kazandı' })).toBeVisible()
  expect(await heard(page)).toEqual([])
  expect(await contexts(page)).toEqual([])
})

test('elin sonunda önce hamle görünür, sonra sonuç duyulur', async ({ page }) => {
  await open(page, '/onizleme/oyun?sahne=son&zar=21')
  await roll(page)
  const after = async () => (await heard(page)).filter(name => name !== 'zar' && name !== 'sira')
  await tap(page, 2)
  await tap(page, 'offA')
  await expect.poll(after).toEqual(['cep'])
  await tap(page, 1)
  await button(page, 'Topla').click()
  await expect.poll(after).toEqual(['cep', 'cep'])
  await button(page, 'Hamleyi onayla').click()
  await expect(page.getByRole('heading', { name: 'Beyaz kazandı' })).toBeVisible()
  await expect.poll(after).toEqual(['cep', 'cep', 'kabul', 'kazanma'])
  // Pirinç yansıması biter, boşta çizim durur.
  await page.waitForTimeout(1600)
  const frames = await page.evaluate(() => window.masa!.stats().frames)
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => window.masa!.stats().frames)).toBe(frames)
})

test('lobiden maça geçişte oyuncular karşılaşır, masa yerinden süzülür', async ({ page }) => {
  await open(page, '/onizleme/gecis')
  // Yavaş makinede tanıtım iki sorgu arasında bitebilir, ikisine tek anda bakılır.
  const met = page.waitForFunction(() => /Rakip bulundu/.test(document.body.innerText) && !/Zar at/.test(document.body.innerText))
  await button(page, 'Hemen oyna').click()
  await met
  await expect(button(page, 'Zar at')).toBeEnabled({ timeout: 10_000 })
  await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
  await expect(page.locator('img[src="/brand/masa.webp"]')).toHaveCount(0)
  await expect(page.getByText('Kaptan Барбаросса')).toBeVisible()
  expect(await heard(page)).toEqual(['eslesme'])
})

test('iki tarafın sözü de baloncuk sesiyle bir kez çıkar', async ({ page }) => {
  const says: object[] = []
  await page.route('**/api/matches/onizleme**', route => {
    if (route.request().method() === 'POST') says.push({ seat: 'A', say: 'selam', no: 1, ageMs: 0 })
    return route.fulfill({ json: { revision: 4, remainingMs: 60_000, says } })
  })
  await open(page, '/onizleme/mac?durum=sira')
  await expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
  const pops = async () => (await heard(page)).filter(name => name === 'balon').length
  await button(page, 'Söz gönder').click()
  await button(page, 'Selam!').click()
  await expect(page.locator('[data-taraf="sen"] [data-soz]')).toBeVisible()
  await expect.poll(pops).toBe(1)
  says.push({ seat: 'B', say: 'kahkaha', no: 1, ageMs: 0 })
  await expect(page.locator('[data-taraf="rakip"] [data-soz]')).toBeVisible({ timeout: 15_000 })
  await expect.poll(pops).toBe(2)
  // Aynı sözleri taşıyan sonraki yanıtlar sesi yinelemez.
  await page.waitForResponse(response => response.url().includes('soz=2'), { timeout: 15_000 })
  await page.waitForTimeout(500)
  expect(await pops()).toBe(2)
})

test.describe('azaltılmış hareketle', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('zar ve pul sesi hareketsiz geçişte de gelir', async ({ page }) => {
    await open(page, '/onizleme/oyun?zar=31')
    await roll(page)
    await tap(page, 8)
    await button(page, '5. hane').click()
    await expect.poll(() => heard(page)).toEqual(['zar', 'zar', 'sira', 'pul'])
  })
})

test('üst üste on kırma sesi tepe sınırını aşmaz', async ({ page }) => {
  await page.goto('/onizleme/ses')
  const peak = await page.evaluate(async ({ graph, samples }) => {
    const context = new OfflineAudioContext(1, 48_000, 48_000)
    const { effects } = (new Function(`return ${graph}`)() as typeof buildGraph)(context)
    const buffer = context.createBuffer(1, samples.length, 48_000)
    buffer.copyToChannel(Float32Array.from(samples), 0)
    for (let i = 0; i < 10; i++) {
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(effects)
      source.start(i * 0.002)
    }
    const data = (await context.startRendering()).getChannelData(0)
    return data.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
  }, { graph: buildGraph.toString(), samples: [...synthesize('kir', 0, 48_000)] })
  expect(peak).toBeGreaterThan(0.4)
  expect(peak).toBeLessThan(1)
})
