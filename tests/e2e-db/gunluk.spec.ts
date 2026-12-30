import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { dayOf } from '@/daily'
import { getDatabase } from '@/server/db/client'
import { dailyClaims, user, wallets } from '@/server/db/schema'
import { join, newEmail, newName } from './yardimci'

test.use({ locale: 'tr-TR' })

test('lobiye ilk girişte sandık açılır, altın bir kez yazılır ve seri görünür', async ({ page }) => {
  const email = newEmail()
  await join(page, email, newName('Ece '), undefined, undefined, false)
  const box = page.getByRole('dialog', { name: 'Günlük sandık' })
  // Yazılım çizicide sahnenin kurulumu birkaç saniye sürebilir.
  await expect(box).toBeVisible({ timeout: 20_000 })
  await box.getByRole('button', { name: 'Sandığı aç' }).click()
  await expect(box.getByText('Kazandın: 20 altın')).toBeVisible({ timeout: 20_000 })
  await box.getByRole('button', { name: 'Kapat' }).click()
  const flame = page.getByRole('button', { name: 'Günlük sandık, 1 günlük seri', exact: true })
  await expect(flame).toBeVisible()

  // Yinelenen istek aynı hediyeyi döndürür, altın bir daha yazılmaz.
  const again = await page.evaluate(async () => (await fetch('/api/gunluk', { method: 'POST' })).json() as Promise<{ gold: number; daily: { streak: number } }>)
  expect(again).toMatchObject({ gold: 20, daily: { streak: 1, gift: { gold: 20, item: null } } })
  const database = getDatabase()
  const [member] = await database.select({ id: user.id }).from(user).where(eq(user.email, email))
  expect(await database.select({ gold: wallets.gold }).from(wallets).where(eq(wallets.userId, member!.id))).toEqual([{ gold: 20 }])
  expect(await database.select({ day: dailyClaims.day, streak: dailyClaims.streak }).from(dailyClaims).where(eq(dailyClaims.userId, member!.id))).toEqual([{ day: dayOf(new Date()), streak: 1 }])

  await page.reload()
  await expect(flame).toBeVisible()
  await page.waitForTimeout(1500)
  await expect(box).toBeHidden()
  await flame.click()
  await expect(box.getByText('Kazandın: 20 altın')).toBeVisible({ timeout: 20_000 })
})
