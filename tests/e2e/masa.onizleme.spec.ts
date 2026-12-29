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

  test('tek özel tahtayı iki taraf da görür, ikisi de özelse herkes kendininkini görür', async ({ page }) => {
    const problems: string[] = []
    page.on('pageerror', error => problems.push(error.message))
    const seen = async (viewer: 'A' | 'B') => {
      await page.getByRole('button', { name: `${viewer} oyuncusu` }).click()
      await settle(page)
      return (await stats(page)).board
    }
    for (const [query, own, rival] of [
      ['', null, null], ['?tahta=tahta-gul', 'tahta-gul', 'tahta-gul'], ['?rakipTahta=tahta-neon', 'tahta-neon', 'tahta-neon'],
      ['?tahta=tahta-gul&rakipTahta=tahta-neon', 'tahta-gul', 'tahta-neon'],
    ] as const) {
      await page.goto('/onizleme/masa' + query)
      await ready(page)
      expect([await seen('A'), await seen('B')], query).toEqual([own, rival])
    }
    const { calls, textures } = await stats(page)
    expect(calls).toBeLessThanOrEqual(40)
    // Değişen tahtanın dokuları geride kalmaz.
    await seen('A')
    await seen('B')
    expect((await stats(page)).textures).toBe(textures)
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

  test('zar, işaret ve el sonu ışığı oyun sırasında yeni gölgelendirici derletmez', async ({ page }) => {
    await page.addInitScript(() => {
      const link = WebGL2RenderingContext.prototype.linkProgram
      const { derleme } = Object.assign(window, { derleme: new Set<string>() })
      WebGL2RenderingContext.prototype.linkProgram = function (program) {
        derleme.add(this.getAttachedShaders(program)!.map(shader => this.getShaderSource(shader)).join())
        return link.call(this, program)
      }
    })
    const compiled = () => page.evaluate(() => (window as unknown as { derleme: Set<string> }).derleme.size)
    await page.goto('/onizleme/masa')
    await ready(page)
    await settle(page)
    const before = await compiled()
    expect(before).toBeGreaterThan(5)
    await page.evaluate(() => new Promise<void>(resolve => window.masa!.setRoll({ id: 101, dice: [6, 1], colors: ['A', 'A'] }, true, resolve)))
    await page.getByRole('button', { name: 'Dolu bar' }).click()
    await page.evaluate(() => window.masa!.glint())
    await page.waitForTimeout(1500)
    expect(await compiled()).toBe(before)
  })

  test('siyah ve beyaz pul her köşede, iki yönde ve her ekranda parlaklıkla ayrılır', async ({ page }) => {
    const found: string[] = []
    for (const [width, height] of [[390, 844], [844, 390], [1280, 800]] as const) {
      await page.setViewportSize({ width, height })
      for (const viewer of ['A', 'B'] as const) {
        await page.goto(`/onizleme/masa?oyuncu=${viewer}`)
        await ready(page)
        await settle(page)
        const { data, info } = await sharp(await page.screenshot()).greyscale().raw().toBuffer({ resolveWithObject: true })
        // Açılışta beşer pulun durduğu dört hane. Her birinin ortasındaki pul yüzü örneklenir.
        const tone = async (spot: 6 | 12 | 13 | 19) => {
          const { x, y } = await page.evaluate(spot => window.masa!.locate(spot), spot)
          const values: number[] = []
          for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) values.push(data[(Math.round(y + dy) * info.width + Math.round(x + dx)) * info.channels]!)
          return values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!
        }
        const [white, black] = [await Promise.all([tone(6), tone(13)]), await Promise.all([tone(12), tone(19)])]
        if (Math.max(...black) > 95 || Math.min(...white) < 170) found.push(`${width}×${height} ${viewer} · beyaz ${white.join()} · siyah ${black.join()}`)
      }
    }
    expect(found).toEqual([])
  })

  test.describe('yavaş cihaz', () => {
    test.use({ deviceScaleFactor: 2 })

    /** Zarı atar, durunca ve kalite seçilince tuvalin genişliğini ve basamağı verir. */
    const roll = async (page: Page, id: number) => {
      await page.evaluate(id => new Promise<void>(resolve => window.masa!.setRoll({ id, dice: [6, 1], colors: ['A', 'A'] }, true, resolve)), id)
      await settle(page)
      const { frames, level } = await stats(page)
      await settle(page)
      expect((await stats(page)).frames, 'boşta çizim').toBe(frames)
      return { level, width: await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width) }
    }
    /** Kareyi verilen genişliğin üstündeki tuvalde geciktirir. */
    const slowAbove = (page: Page, width: number) => page.addInitScript(limit => {
      const original = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = callback => original(() => setTimeout(() => callback(performance.now()), (document.querySelector('canvas')?.width ?? 0) > limit ? 22 : 0))
    }, width)

    test('çözünürlük ve gölge bir basamak iner, akıcı olunca orada kalır, yeni masa aynı basamakla açılır', async ({ page }) => {
      await slowAbove(page, 600)
      await page.goto('/onizleme/masa')
      await ready(page)
      expect((await stats(page)).level).toBe(0)
      expect(await roll(page, 101)).toEqual({ level: 1, width: 585 })
      const { data } = await sharp(await page.locator('canvas').screenshot()).resize(39, 84, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      expect(new Set(data).size, 'tuval boş kalmaz').toBeGreaterThan(40)
      expect(await roll(page, 102)).toEqual({ level: 1, width: 585 })
      await page.getByRole('button', { name: 'Masayı kapat' }).click()
      await page.getByRole('button', { name: 'Masayı aç' }).click()
      await ready(page)
      expect((await stats(page)).level).toBe(1)
    })

    test('inmek hızlandırmıyorsa eski görüntüye döner', async ({ page }) => {
      await slowAbove(page, 0)
      await page.goto('/onizleme/masa')
      await ready(page)
      const seen: number[] = []
      for (let id = 101; id < 107; id++) seen.push((await roll(page, id)).level)
      expect(seen[0]).toBeGreaterThan(0)
      expect(seen).toContain(3)
      expect(seen.slice(-2)).toEqual([0, 0])
      expect(await roll(page, 107)).toEqual({ level: 0, width: 780 })
    })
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
