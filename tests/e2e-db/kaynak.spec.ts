import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { defaultSettings } from '@/audio/settings'
import { newPair, seatAt, table } from './masa'

test.describe.configure({ timeout: 120_000 })
test.use({ locale: 'tr-TR', actionTimeout: 15_000 })
test.skip(({ browserName }) => browserName !== 'chromium', 'Sayaçlar yalnız Chrome protokolünde var.')

/** Açılan her WebGL ve ses bağlamını zayıf bağla izler, böylece ölçüm kaynağı kendisi ayakta tutmaz. */
const watchResources = (page: Page) => page.addInitScript(() => {
  const counts = Object.assign(window, { sayim: { masalar: [] as WeakRef<WebGL2RenderingContext>[], sesler: 0, dokular: new WeakMap<WebGL2RenderingContext, number>(), tamponlar: 0 } }).sayim
  const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...args: unknown[]) => RenderingContext | null
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const context = getContext.apply(this, args)
    if (context instanceof WebGL2RenderingContext && !counts.masalar.some(known => known.deref() === context)) counts.masalar.push(new WeakRef(context))
    return context
  } as typeof HTMLCanvasElement.prototype.getContext
  const gl = WebGL2RenderingContext.prototype
  const { createTexture, deleteTexture, createBuffer, deleteBuffer } = gl
  const count = (context: WebGL2RenderingContext, change: number) => counts.dokular.set(context, (counts.dokular.get(context) ?? 0) + change)
  gl.createTexture = function () { count(this, 1); return createTexture.call(this) }
  gl.deleteTexture = function (item) { if (item) count(this, -1); deleteTexture.call(this, item) }
  gl.createBuffer = function () { counts.tamponlar++; return createBuffer.call(this) }
  gl.deleteBuffer = function (item) { if (item) counts.tamponlar--; deleteBuffer.call(this, item) }
  const Original = window.AudioContext
  window.AudioContext = class extends Original { constructor(...args: ConstructorParameters<typeof Original>) { super(...args); counts.sesler++ } }
})

async function measure(page: Page, session: CDPSession) {
  for (let i = 0; i < 2; i++) await session.send('HeapProfiler.collectGarbage')
  const { metrics } = await session.send('Performance.getMetrics')
  const value = (name: string) => metrics.find(metric => metric.name === name)!.value
  const own = await page.evaluate(() => {
    const { masalar, sesler, dokular, tamponlar } = (window as unknown as { sayim: { masalar: WeakRef<WebGL2RenderingContext>[]; sesler: number; dokular: WeakMap<WebGL2RenderingContext, number>; tamponlar: number } }).sayim
    // Three.js dört boş dokuyu elle silmez, onlar bırakılan bağlamla gider.
    const kalanDoku = Math.max(0, ...masalar.map(item => item.deref()).map(context => (context ? dokular.get(context)! - 4 : 0)))
    return { canvas: document.querySelectorAll('canvas').length, acikMasa: masalar.filter(item => item.deref()?.isContextLost() === false).length, sesler, kalanDoku, tamponlar }
  })
  return { ...own, dinleyici: value('JSEventListeners'), dugum: value('Nodes'), sesDugumu: value('AudioHandlers'), yiginMB: Math.round(value('JSHeapUsedSize') / 1e5) / 10 }
}

test('on kez masaya girip çıkınca canvas, doku, ses düğümü ve dinleyici birikmez', async ({ page: ali, browser }) => {
  await watchResources(ali)
  // Ortam sesi açıkken sürekli çalan bir kaynak da vardır.
  await ali.addInitScript(settings => localStorage.setItem('sedef-ses', settings), JSON.stringify({ ...defaultSettings, ambience: 0.5 }))
  const vera = await (await browser.newContext({ locale: 'ru-RU' })).newPage()
  const people = await newPair(ali, vera)
  await seatAt([ali, vera], people, [{ type: 'opening', dice: { A: 6, B: 1 } }])
  const session = await ali.context().newCDPSession(ali)
  await session.send('Performance.enable')

  const samples: Awaited<ReturnType<typeof measure>>[] = []
  for (let i = 0; i < 10; i++) {
    await expect(ali.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 20_000 })
    await ali.getByRole('button', { name: 'Maç menüsü' }).click()
    await ali.getByRole('button', { name: table.tr.lobby }).click()
    const back = ali.getByRole('button', { name: 'Maça dön' })
    await expect(back).toBeVisible()
    samples.push(await measure(ali, session))
    await back.click()
  }
  await vera.context().close()
  test.info().annotations.push({ type: 'kaynak', description: JSON.stringify([samples[1], samples[9]]) })
  console.log('ÖLÇÜM · kaynak · ' + JSON.stringify([samples[1], samples[5], samples[9]]))

  const [warm, last] = [samples[1]!, samples[9]!]
  for (const sample of samples) expect(sample).toMatchObject({ canvas: 0, acikMasa: 0, kalanDoku: 0, tamponlar: 0, sesler: samples[0]!.sesler })
  expect(last.sesDugumu).toBeLessThanOrEqual(warm.sesDugumu)
  expect(last.dinleyici - warm.dinleyici, 'dinleyici artışı').toBeLessThanOrEqual(8)
  expect(last.dugum - warm.dugum, 'DOM düğümü artışı').toBeLessThanOrEqual(60)
  expect(last.yiginMB / warm.yiginMB, 'yığın artışı').toBeLessThan(1.5)
})
