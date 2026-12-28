import { expect, type Page } from '@playwright/test'
import type { MatchView, Rematch } from '@/play/match-view'

/** Maç ekranının iki dildeki adları. */
export const table = {
  tr: { roll: 'Zar at', confirm: 'Hamleyi onayla', options: /^(Oynanabilir pullar|Gidilebilecek yerler|Nasıl oynansın\?)$/, won: 'Kazandın', lost: 'Kaybettin', lobby: 'Lobiye dön' },
  ru: { roll: 'Бросить кости', confirm: 'Подтвердить ход', options: /^(Шашки, которыми можно пойти|Куда можно пойти|Как пойти\?)$/, won: 'Вы победили', lost: 'Вы проиграли', lobby: 'В лобби' },
}
type Texts = (typeof table)['tr']

const matchUrl = /\/mac\/([0-9a-f-]{36})$/

/** Ekran kendiliğinden masaya geçince maçın kimliğini verir. */
export async function seatedAt(page: Page, previous?: string): Promise<string> {
  await expect.poll(() => { const id = matchUrl.exec(page.url())?.[1]; return id !== undefined && id !== previous }, { timeout: 15_000 }).toBe(true)
  await expect(page.locator('[data-hazir]')).toBeVisible()
  return matchUrl.exec(page.url())![1]!
}

/** Sayfanın kendi oturumuyla okur. */
export const readMatch = (page: Page, id: string) => page.evaluate(async id => (await fetch(`/api/matches/${id}`)).json(), id) as Promise<{ match: MatchView; rematch: Rematch | null }>

export async function resign(page: Page, id: string): Promise<void> {
  const { match } = await readMatch(page, id)
  const status = await page.evaluate(async ([id, expectedRevision]) => (await fetch(`/api/matches/${id}/commands`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'resign', commandId: crypto.randomUUID(), expectedRevision }),
  })).status, [id, match.revision] as const)
  expect(status).toBe(200)
}

/** Erişilebilir düğmelerle bir turu tamamlar ve onaylar. */
export async function playTurn(page: Page, t: Texts): Promise<void> {
  const done = page.getByRole('button', { name: t.confirm, disabled: false })
  const option = page.getByRole('group', { name: t.options }).getByRole('button').first()
  for (let taps = 0; taps < 16; taps++) {
    await expect(done.or(option).first()).toBeVisible({ timeout: 15_000 })
    if (await done.isVisible()) return done.click()
    // Pul düğmeleri ekranda görünmez, klavye ve ekran okuyucu içindir.
    await option.press('Enter')
  }
  throw new Error('Tur tamamlanamadı')
}
