import { expect, type Page } from '@playwright/test'
import { cachedFiles } from '@/pwa/policy'

const font = /^\/_next\/static\/media\/[^/]+\.woff2$/

/** Cache Storage'ın tamamı: önbellek adı → saklanan adresler. */
export const cacheContents = (page: Page) => page.evaluate(async () => Object.fromEntries(await Promise.all(
  (await caches.keys()).map(async name => [name, (await (await caches.open(name)).keys()).map(({ url }) => url.replace(location.origin, ''))] as const),
))) as Promise<Record<string, string[]>>

/** Servis çalışanı kurulup dosyalarını saklayana kadar bekler. */
export async function workerReady(page: Page): Promise<void> {
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(async () => Object.values(await cacheContents(page)).flat().length).toBeGreaterThanOrEqual(cachedFiles.length)
}

/** Tek önbellek vardır ve içinde izin listesindeki dosyalarla yazı tiplerinden başka bir şey yoktur. */
export async function expectOnlyPublicFiles(page: Page): Promise<void> {
  const contents = await cacheContents(page)
  expect(Object.keys(contents)).toHaveLength(1)
  const files = Object.values(contents)[0]!
  expect(files.filter(file => !font.test(file)).sort()).toEqual([...cachedFiles].sort())
}
