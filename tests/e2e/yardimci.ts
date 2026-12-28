import { expect, type Page } from '@playwright/test'

export const phoneSizes = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]

/** Yatay taşma, kesilen yazı ve kadraj dışında veya 44 px altında kalan hedef olmamalı. Next geliştirici düğmesi sayılmaz. */
export async function expectFits(page: Page, size: { width: number; height: number }) {
  const label = `${size.width}×${size.height}`
  await page.setViewportSize(size)
  const clipped = await page.evaluate(() => {
    const wide = document.documentElement.scrollWidth > window.innerWidth ? ['sayfa'] : []
    const texts = [...document.querySelectorAll<HTMLElement>('h1, p, label, button')]
      .filter(element => element.scrollWidth > element.clientWidth + 1)
    return [...wide, ...texts.map(element => element.innerText)]
  })
  expect(clipped, `${label} taşan metin`).toEqual([])
  for (const target of await page.locator('header, main').locator('button, input').all()) {
    await expect(target, label).toBeInViewport({ ratio: 1 })
    const { height } = (await target.boundingBox())!
    expect(height, label).toBeGreaterThanOrEqual(44)
    expect(height, `${label} uzayan hedef`).toBeLessThanOrEqual(64)
  }
}

export const missingImages = (page: Page) => page.evaluate(async () => {
  const images = [...document.images]
  await Promise.all(images.map(image => image.decode().catch(() => {})))
  return images.filter(image => image.naturalWidth === 0).map(image => image.src)
})
