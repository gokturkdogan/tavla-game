import { expect, test } from '@playwright/test'
import { table, seatTwo } from './masa'
import { join, newEmail, newName } from './yardimci'

test.describe.configure({ timeout: 90_000 })
test.use({ locale: 'tr-TR' })

const practice = { name: 'Antrenman modu', exact: true }

test('antrenman hızlı oyunun hemen altından açılır, oyuncunun adıyla oynanır ve lobiye döner', async ({ page }) => {
  const name = newName('Ali ')
  await join(page, newEmail(), name)
  const quick = (await page.getByRole('button', { name: 'Hemen oyna' }).boundingBox())!
  const below = (await page.getByRole('button', practice).boundingBox())!
  expect(below.y).toBeGreaterThanOrEqual(quick.y + quick.height)
  expect(below.y - quick.y - quick.height).toBeLessThan(below.height)

  await page.getByRole('button', practice).click()
  await expect(page).toHaveURL('/antrenman')
  await page.getByRole('button', { name: 'Zor', exact: true }).click()
  await expect(page.getByText('Bilgisayar · Zor')).toBeVisible()
  await expect(page.getByText(name).first()).toBeVisible()
  await expect(page.getByRole('button', { name: table.tr.roll })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Maç menüsü' }).click()
  await page.getByRole('button', { name: 'Lobiye dön' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Hemen oyna' })).toBeVisible()
})

test('süren maçı olan oyuncu antrenman yerine lobide maçını görür', async ({ page: ali, browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'ru-RU' })
  await seatTwo(ali, await context.newPage())
  await ali.goto('/antrenman')
  await expect(ali).toHaveURL('/')
  await expect(ali.getByRole('heading', { name: 'Maçın sürüyor' })).toBeVisible()
  await expect(ali.getByRole('button', practice)).toHaveCount(0)
  await context.close()
})
