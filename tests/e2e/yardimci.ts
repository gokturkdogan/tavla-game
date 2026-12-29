import { expect, type Page } from '@playwright/test'

export const phoneSizes = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
]
/** Telefonlar, iki yönde tablet ve masaüstü. */
export const screenSizes = [...phoneSizes, { width: 820, height: 1180 }, { width: 1180, height: 820 }, { width: 1280, height: 800 }]

/** Yatay taşma, kesilen yazı ve kadraj dışında veya 44 px altında kalan hedef olmamalı. Kapalı pencerelerin içi, Next geliştirici düğmesi ve yalnız odaklanınca görünen 1 px düğmeler sayılmaz. */
export async function expectFits(page: Page, size: { width: number; height: number }) {
  const label = `${size.width}×${size.height}`
  await expectNoClipping(page, size)
  for (const target of await page.locator('header, main').locator('button:visible, input:visible').all()) {
    const { width, height } = (await target.boundingBox())!
    if (width <= 1) continue
    await expect(target, label).toBeInViewport({ ratio: 1 })
    expect(height, label).toBeGreaterThanOrEqual(44)
    expect(height, `${label} uzayan hedef`).toBeLessThanOrEqual(64)
  }
}

/** Kayan uzun sayfada hedeflere kaydırarak ulaşılır. Boyut kuralı aynıdır. */
export async function expectReachable(page: Page, size: { width: number; height: number }) {
  await expectNoClipping(page, size)
  const problems = await page.locator('header, main').locator('button:visible, input:visible').evaluateAll(targets => targets.flatMap(target => {
    target.scrollIntoView({ block: 'center', behavior: 'instant' })
    const { left, right, top, bottom, width, height } = target.getBoundingClientRect()
    const reachable = left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight
    return reachable && Math.min(width, height) >= 44 ? [] : [`${target.outerHTML.slice(0, 80)} ${width}×${height}`]
  }))
  expect(problems, `${size.width}×${size.height}`).toEqual([])
}

async function expectNoClipping(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  const clipped = await page.evaluate(() => {
    const wide = document.documentElement.scrollWidth > window.innerWidth ? ['sayfa'] : []
    const texts = [...document.querySelectorAll<HTMLElement>('h1, p, label, button')]
      .filter(element => element.offsetWidth > 1 && element.scrollWidth > element.clientWidth + 1)
    return [...wide, ...texts.map(element => element.innerText)]
  })
  expect(clipped, `${size.width}×${size.height} taşan metin`).toEqual([])
}

export const missingImages = (page: Page) => page.evaluate(async () => {
  const images = [...document.images]
  // Ekranın altındaki tembel görsel kaydırmadan inmez, burada hemen istenir.
  for (const image of images) image.loading = 'eager'
  await Promise.all(images.map(image => image.decode().catch(() => {})))
  return images.filter(image => image.naturalWidth === 0).map(image => image.src)
})

/** Sekme arka plana alınır veya öne gelir. Başsız tarayıcı bunu kendisi yapmaz. */
export const setHidden = (page: Page, hidden: boolean) => page.evaluate(value => {
  Object.defineProperty(document, 'hidden', { configurable: true, value })
  document.dispatchEvent(new Event('visibilitychange'))
}, hidden)

/** Güvenlik kuralının engellediği her şeyi biriktirir. Sayfa açılmadan çağrılır. */
export async function watchPolicy(page: Page): Promise<string[]> {
  const blocked: string[] = []
  await page.exposeBinding('kuralBildir', (_source, text: string) => blocked.push(text))
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', event =>
    (window as unknown as { kuralBildir: (text: string) => void }).kuralBildir(`${event.violatedDirective} · ${event.blockedURI} · ${event.sourceFile}`)))
  return blocked
}
