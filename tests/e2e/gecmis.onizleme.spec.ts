import { expect, test, type Page } from '@playwright/test'
import type { Bond, FriendAnswer, Profiles } from '@/friends'
import type { MatchHistory, PastMatch } from '@/play/match-view'
import { chooseLanguage, expectReachable, phoneSizes } from './yardimci'

const match = (id: number, own: Partial<PastMatch> = {}): PastMatch => ({
  id: String(id), finishedAt: new Date(Date.UTC(2026, 10, 20, 18, 30) - id * 86_400_000).toISOString(),
  seat: 'A', won: id % 2 === 0, kind: 'normal', points: 1, reason: 'board', rival: { name: `Rakip ${id}`, avatar: 'baykus', frame: null, effect: null }, earned: null, ...own,
})
const first: MatchHistory = {
  played: 5, won: 3, next: '3',
  matches: [
    match(1, { kind: 'mars', points: 2, reason: 'resign', rival: { name: 'Kaptan Барбаросса', avatar: 'kaptan', frame: 'cerceve-neon', effect: 'isim-pembe' }, earned: { points: 143, gold: 100 } }),
    match(2, { kind: 'katmerli', points: 3, reason: 'timeout', won: false }), match(3),
  ],
}
/** İlk sayfa hep aynıdır, sonrakiler sırayla verilir. Null ağın kopmasıdır. Sonraki sayfa isteklerini döndürür. */
async function serve(page: Page, opening: MatchHistory, later: (MatchHistory | null)[] = []): Promise<string[]> {
  const asked: string[] = []
  await page.route('**/api/matches**', route => {
    const { search } = new URL(route.request().url())
    if (!search) return route.fulfill({ json: opening })
    asked.push(search)
    const answer = later.shift()
    return answer ? route.fulfill({ json: answer }) : route.abort()
  })
  await page.goto('/onizleme/profil?bolum=maclar')
  return asked
}

for (const locale of ['tr-TR', 'ru-RU']) {
  test(`${locale} maç geçmişi her boyutta sığar`, async ({ browser }) => {
    const page = await (await browser.newContext({ locale })).newPage()
    await serve(page, first)
    await expect(page.getByRole('listitem').filter({ has: page.locator('time') })).toHaveCount(3)
    for (const size of phoneSizes) await expectReachable(page, size)
    await page.context().close()
  })
}

test.describe('maç geçmişi', () => {
  test.use({ locale: 'tr-TR' })
  const rows = (page: Page) => page.getByRole('listitem').filter({ has: page.locator('time') })

  test('sayfalar eklenir, araya giren maç satır çoğaltmaz, dil değişince yalnız yazılar değişir', async ({ page }) => {
    const asked = await serve(page, first, [{ played: 6, won: 4, next: null, matches: [match(3), match(4), match(5)] }])
    await expect(rows(page).first()).toContainText('Kaptan Барбаросса')
    await expect(rows(page).first()).toContainText(/Mars · teslim.*143 puan.*100 altın/)
    await expect(rows(page).nth(1)).toContainText('Kaybettin')
    await expect(rows(page).nth(1)).toContainText('Katmerli mars · süre doldu')
    // Ödülü yazılmamış maç kazanç göstermez.
    await expect(rows(page).nth(1)).not.toContainText('puan')
    await expect(page.getByText('5 maç · 3 galibiyet')).toBeVisible()
    await page.getByRole('button', { name: 'Daha fazla göster' }).click()
    await expect(rows(page)).toHaveCount(5)
    await expect(page.getByText('6 maç · 4 galibiyet')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Daha fazla göster' })).toHaveCount(0)

    await chooseLanguage(page, 'Русский')
    await expect(page.getByText('6 партий · 4 победы')).toBeVisible()
    await expect(rows(page)).toHaveCount(5)
    await expect(rows(page).first()).toContainText(/Марс · сдача.*143 очка.*100 монет/)
    expect(asked).toEqual(['?after=3'])
  })

  test('boş geçmiş nedenini söyler', async ({ page }) => {
    await serve(page, { played: 0, won: 0, next: null, matches: [] })
    await expect(page.getByText('Henüz biten maçın yok. İlk maçından sonra sonucu burada görürsün.')).toBeVisible()
    await expect(page.getByRole('button', { name: /Daha fazla|Tekrar dene/ })).toHaveCount(0)
  })

  test('kopan sayfa listeyi silmez, aynı sayfa yeniden istenir', async ({ page }) => {
    const asked = await serve(page, first, [null, { played: 5, won: 3, next: null, matches: [match(4), match(5)] }])
    await page.getByRole('button', { name: 'Daha fazla göster' }).click()
    const retry = page.getByRole('button', { name: 'Tekrar dene' })
    await expect(retry).toBeEnabled()
    await expect(rows(page)).toHaveCount(3)
    await retry.click()
    await expect(rows(page)).toHaveCount(5)
    await expect(retry).toHaveCount(0)
    expect(asked).toEqual(['?after=3', '?after=3'])
  })
})

const profiles = (bond: Bond): Profiles => ({
  standings: { A: { rank: 12, points: 1_840, played: 41, won: 23, recent: [true, false, true] }, B: { rank: null, points: 7_204, played: 2, won: 0, recent: [false, false] } },
  bond,
})
/** Rakip profilinin iki ucu. Gönderilen gövdeleri döndürür. */
async function serveProfiles(page: Page, bond: Bond, answer: FriendAnswer | 'kapali' = 'kapali'): Promise<unknown[]> {
  const sent: unknown[] = []
  await page.route('**/api/matches/*/players', route => route.fulfill({ json: profiles(bond) }))
  await page.route('**/api/arkadaslar', route => {
    sent.push(route.request().postDataJSON())
    return answer === 'kapali' ? route.fulfill({ status: 429, json: { hata: 'cokIstek' }, headers: { 'retry-after': '60' } }) : route.fulfill({ json: answer })
  })
  return sent
}

for (const locale of ['tr-TR', 'ru-RU']) {
  test(`${locale} geçmişten açılan profil telefonda sığar`, async ({ browser }) => {
    const page = await (await browser.newContext({ locale })).newPage()
    await serve(page, first)
    await serveProfiles(page, 'received')
    await page.getByRole('button', { name: /Kaptan Барбаросса/ }).click()
    const box = page.getByRole('dialog')
    await expect(box.getByText('41', { exact: true })).toBeVisible()
    for (const size of phoneSizes) {
      await page.setViewportSize(size)
      const over = await box.evaluate(dialog => Math.max(...[dialog, ...dialog.querySelectorAll('li, dl, dl > div, button')].map(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)))
      expect(over, JSON.stringify(size)).toBeLessThanOrEqual(0)
      const buttons = box.getByRole('button')
      await expect(buttons).toHaveCount(2)
      for (const button of await buttons.all()) {
        await button.scrollIntoViewIfNeeded()
        await expect(button, JSON.stringify(size)).toBeInViewport({ ratio: 1 })
      }
    }
    await page.context().close()
  })
}

test.describe('geçmişten profil', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })
  const box = (page: Page) => page.getByRole('dialog', { name: 'Oyuncular' })
  const row = (page: Page) => page.getByRole('button', { name: 'Oyuncu profillerini aç, Kaptan Барбаросса' })

  test('satır oyundaki kutuyu açar, koltuk doğru okunur ve istek maçla gider', async ({ page }) => {
    await serve(page, { ...first, matches: [match(1, { seat: 'B', rival: { name: 'Kaptan Барбаросса', avatar: 'kaptan', frame: null, effect: null } })] })
    const sent = await serveProfiles(page, 'none', { bond: 'sent', book: { friends: [], received: [], sent: [], alerts: [] } })
    await row(page).click()
    // Oyuncu B koltuğunda oturmuştu, kendi karnesi önce yazar.
    const [own, rival] = [box(page).getByRole('list').first().locator('> li').nth(0), box(page).getByRole('list').first().locator('> li').nth(1)]
    // Geçmişin liste kuralları kutuya sızarsa avatar çerçevesinin üstü kesilir.
    await expect(box(page).getByRole('list').first()).toHaveCSS('padding-top', '14px')
    await expect(own).toContainText('Işıl Щукина')
    await expect(own).toContainText('7.204 puan')
    await expect(rival).toContainText('Kaptan Барбаросса')
    await expect(rival).toContainText('1.840 puan')
    await box(page).getByRole('button', { name: 'Arkadaş ekle' }).click()
    await expect(box(page).getByRole('button', { name: 'İstek gönderildi' })).toBeDisabled()
    expect(sent).toEqual([{ mac: '1' }])
    await page.keyboard.press('Escape')
    await expect(box(page)).toHaveCount(0)
    await expect(row(page)).toBeFocused()
  })

  test('istek gitmezse neden yazar ve düğme açık kalır, arkadaşsa kapalıdır', async ({ page }) => {
    await serve(page, first)
    await serveProfiles(page, 'none')
    await row(page).click()
    await box(page).getByRole('button', { name: 'Arkadaş ekle' }).click()
    await expect(box(page).getByText(/Çok fazla|çok/i)).toBeVisible()
    await expect(box(page).getByRole('button', { name: 'Arkadaş ekle' })).toBeEnabled()
    await box(page).getByRole('button', { name: 'Kapat' }).click()
    await serveProfiles(page, 'friends')
    await row(page).click()
    await expect(box(page).getByRole('button', { name: 'Arkadaşsınız' })).toBeDisabled()
  })
})
