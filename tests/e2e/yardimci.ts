import { expect, type Page } from '@playwright/test'
import type { Bond, Profile } from '@/friends'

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
  // Ekranın altındaki tembel görsel kaydırmadan inmez, eşi hemen istenir. Sayfanın kendi görseline dokunmak React'in ilk karşılaştırmasını bozardı.
  const images = [...document.images].map(({ src, currentSrc }) => Object.assign(new Image(), { src: currentSrc || src }))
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

/** Üst çubuktaki tek ayar düğmesi ve açtığı panel: dil, ses, üyede profil. */
export const settingsButton = (page: Page) => page.getByRole('button', { name: /^(Ayarlar|Настройки)$/ })
export const settingsPanel = (page: Page) => page.getByRole('dialog', { name: /^(Ayarlar|Настройки)$/ })

export async function chooseLanguage(page: Page, name: 'Türkçe' | 'Русский') {
  const panel = settingsPanel(page)
  await settingsButton(page).click()
  await panel.getByRole('button', { name }).click()
  await panel.getByRole('button', { name: /^(Kapat|Закрыть)$/ }).click()
  await expect(panel).toBeHidden()
}

const plain = { avatar: 'tilki', frame: null, effect: null } as const
/** Profil kutusunun karne ucu. Sorulan adları sırayla döndürür. Bağ verilmezse oyuncu kendi profilini açmıştır. */
export async function serveProfiles(page: Page, bondOf: (name: string) => Bond | null = () => 'none', isDown: () => boolean = () => false): Promise<string[]> {
  const asked: string[] = []
  await page.route('**/api/oyuncular?**', route => {
    const name = new URL(route.request().url()).searchParams.get('ad')!
    asked.push(name)
    const profile: Profile = { player: { name, ...plain }, standing: { rank: 12, points: 1_840, played: 41, won: 23, recent: [true, false, true] }, bond: bondOf(name) }
    return isDown() ? route.abort() : route.fulfill({ json: profile })
  })
  return asked
}

/** Profil kutusu dar ve yatay telefonda taşmaz, düğmelerin hepsine ulaşılır. */
export async function expectSheetFits(page: Page, buttons: number) {
  const box = page.getByRole('dialog', { name: /^(Oyuncu profili|Профиль игрока)$/ })
  await expect(box.getByText('41', { exact: true })).toBeVisible()
  for (const size of phoneSizes) {
    await page.setViewportSize(size)
    const over = await box.evaluate(dialog => Math.max(...[dialog, ...dialog.querySelectorAll('div, dl, h3, button')].map(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)))
    expect(over, JSON.stringify(size)).toBeLessThanOrEqual(0)
    await expect(box.getByRole('button')).toHaveCount(buttons)
    for (const target of [box.locator('ol'), ...await box.getByRole('button').all()]) {
      await target.scrollIntoViewIfNeeded()
      await expect(target, JSON.stringify(size)).toBeInViewport({ ratio: 0.99 })
    }
  }
}
