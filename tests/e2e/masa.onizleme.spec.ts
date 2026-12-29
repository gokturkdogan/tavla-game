import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import type { SceneStats, TableScene } from '@/scene/table-scene'

declare global {
  interface Window { masa?: TableScene | null; eski?: TableScene | null }
}

const ready = (page: Page) => expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
const stats = (page: Page) => page.evaluate(() => window.masa!.stats())
const settle = (page: Page) => page.waitForTimeout(400)

// Yazılım çizicili CI makinesinde sahne kurulumu birkaç saniye sürebilir.
test.describe.configure({ timeout: 90_000 })

test.describe('3D masa', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })

  test('dolu bir kare çizer, bütçede kalır ve boşta çizmez', async ({ page }) => {
    const problems: string[] = []
    page.on('pageerror', error => problems.push(error.message))
    page.on('console', message => { if (/error|warning/.test(message.type()) && !/GPU stall/.test(message.text())) problems.push(message.text()) })
    await page.goto('/onizleme/masa')
    await ready(page)
    await expect(page.getByRole('img', { name: 'Tavla masası' })).toBeVisible()
    await settle(page)

    const { data, info } = await sharp(await page.locator('canvas').screenshot()).resize(39, 84, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const colors = new Set(Array.from({ length: info.width * info.height }, (_, i) =>
      [0, 1, 2].map(channel => data[i * info.channels + channel]! >> 4).join()))
    expect(colors.size, 'farklı renk sayısı').toBeGreaterThan(40)

    const first: SceneStats = await stats(page)
    expect(first.calls).toBeLessThanOrEqual(40)
    expect(first.triangles).toBeLessThanOrEqual(150_000)
    await settle(page)
    expect((await stats(page)).frames).toBe(first.frames)

    await page.getByRole('button', { name: '15 yığın' }).click()
    await settle(page)
    const changed = (await stats(page)).frames - first.frames
    expect(changed).toBeGreaterThan(0)
    expect(changed).toBeLessThanOrEqual(2)
    expect(problems).toEqual([])
  })

  test('açılıp kapanınca canvas ve GPU kaynağı biriktirmez', async ({ page }) => {
    const warnings: string[] = []
    page.on('console', message => { if (/context/i.test(message.text())) warnings.push(message.text()) })
    await page.goto('/onizleme/masa')
    await ready(page)
    const before = await stats(page)
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => { window.eski = window.masa })
      await page.getByRole('button', { name: 'Masayı kapat' }).click()
      await expect(page.locator('canvas')).toHaveCount(0)
      expect(await page.evaluate(() => window.eski!.stats())).toMatchObject({ geometries: 0, textures: 0 })
      await page.getByRole('button', { name: 'Masayı aç' }).click()
      await ready(page)
    }
    const after = await stats(page)
    expect([after.geometries, after.textures]).toEqual([before.geometries, before.textures])
    expect(warnings.filter(text => !/Context Lost/.test(text))).toEqual([])
  })

  test('ekran kartı bağlamı kaybolunca masayı yeniden kurar', async ({ page }) => {
    await page.goto('/onizleme/masa')
    await ready(page)
    await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      canvas.dataset.eski = ''
      canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
    })
    await expect(page.locator('canvas:not([data-eski])')).toHaveCount(1, { timeout: 20_000 })
    await ready(page)
    expect((await stats(page)).calls).toBeGreaterThan(5)
  })

  test('ekran dönünce canvas yeni boyuta uyar', async ({ page }) => {
    await page.goto('/onizleme/masa')
    await ready(page)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect.poll(() => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.height])).toEqual([844, 390])
  })

  test.describe('WebGL olmayan tarayıcı', () => {
    test.use({ locale: 'ru-RU' })

    test('boş canvas yerine sade tahta ve açıklama gösterir', async ({ page }) => {
      await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
      await page.goto('/onizleme/masa')
      await expect(page.getByRole('status')).toHaveText('3D-доска не открылась, играть можно на простой.')
      await expect(page.locator('canvas')).toHaveCount(0)
    })
  })
})

test('3D paketi yalnız masa açılınca iner', async ({ page }) => {
  const withThree = async (path: string) => {
    const scripts: Promise<boolean>[] = []
    const collect = (response: { url: () => string; text: () => Promise<string> }) => {
      if (/\.js(\?|$)/.test(response.url())) scripts.push(response.text().then(text => text.includes('WebGLShadowMap'), () => false))
    }
    page.on('response', collect)
    await page.goto(path, { waitUntil: 'networkidle' })
    page.off('response', collect)
    return (await Promise.all(scripts)).some(Boolean)
  }
  expect(await withThree('/onizleme/giris')).toBe(false)
  expect(await withThree('/onizleme/lobi')).toBe(false)
  expect(await withThree('/onizleme/masa')).toBe(true)
})
