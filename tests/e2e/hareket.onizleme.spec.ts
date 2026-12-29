import { expect, test, type Page } from '@playwright/test'

test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

const scale = (page: Page) => page.evaluate(() => visualViewport!.scale)

for (const path of ['/onizleme/giris', '/onizleme/lobi', '/onizleme/profil', '/onizleme/oyun?zar=61']) {
  test(`${path} iki parmakla büyümez, uçta esnemez`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
    const input = await page.context().newCDPSession(page)
    const pinch = () => input.send('Input.synthesizePinchGesture', { x: 195, y: 420, scaleFactor: 2, relativeSpeed: 1600, gestureSourceType: 'touch' })
    await pinch()
    expect(await scale(page)).toBe(1)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY)).toBe('none')
    // Kural kalkınca aynı hareket büyütür. Böylece testin hareketi gerçekten yaptığı bilinir.
    await page.addStyleTag({ content: '* { touch-action: auto !important }' })
    await pinch()
    expect(await scale(page)).toBeGreaterThan(1)
  })
}

test('dokunmatik yüzeyle yakınlaştırma durur, düz kaydırma sürer', async ({ page }) => {
  await page.goto('/onizleme/profil')
  await expect(page.getByRole('tablist')).toBeVisible()
  const stopped = (ctrlKey: boolean) => page.evaluate(ctrl => !document.body.dispatchEvent(new WheelEvent('wheel', { ctrlKey: ctrl, deltaY: 10, bubbles: true, cancelable: true })), ctrlKey)
  await expect.poll(() => stopped(true)).toBe(true)
  expect(await stopped(false)).toBe(false)
})

test('açık pencerenin arkasındaki sayfa kaymaz, kapanınca yeniden kayar', async ({ page }) => {
  await page.goto('/onizleme/profil')
  await page.getByRole('button', { name: 'Nasıl kazanılır?' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const before = await page.evaluate(() => scrollY)
  await page.mouse.move(195, 20)
  await page.mouse.wheel(0, 400)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => scrollY)).toBe(before)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
})
