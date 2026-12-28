import { expect, test, type Page, type Route } from '@playwright/test'
import { initialBoard } from '@/game'
import type { MatchView, Rematch } from '@/play/match-view'
import { expectFits, phoneSizes } from './yardimci'

// Sunucunun yanıtını test verir, ekranın ağ kesintisi ve gecikmedeki davranışı ölçülür.
const players = { A: { name: 'Işıl', avatar: 'tilki' }, B: { name: 'Kaptan', avatar: 'kaptan' } } as const
const mine: MatchView = {
  id: 'onizleme', revision: 4, seat: 'A', players, ending: null, remainingMs: 60_000,
  state: { phase: 'roll', board: initialBoard, player: 'A' }, last: { type: 'turn', player: 'B', steps: [] }, roll: { id: 3, dice: [5, 3], colors: ['B', 'B'] },
}
const rolled: MatchView = {
  ...mine, revision: 5, state: { phase: 'move', board: initialBoard, player: 'A', dice: [3, 1] },
  last: { type: 'roll', player: 'A', dice: [3, 1] }, roll: { id: 5, dice: [3, 1], colors: ['A', 'A'] },
}
type Sent = Record<string, unknown>

async function serve(page: Page, routes: { get: () => object; command?: (route: Route, body: Sent) => Promise<void>; vote?: (body: Sent) => Rematch }) {
  await page.route('**/api/matches/onizleme**', async route => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: routes.get() })
    const body = request.postDataJSON() as Sent
    if (request.url().endsWith('/rematch')) return route.fulfill({ json: { rematch: routes.vote!(body) } })
    return routes.command!(route, body)
  })
}

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })
    for (const query of ['durum=sira', 'durum=sure&rakip=accepted', 'durum=teslim&rakip=gone', 'durum=sure&rakip=undecided']) {
      test(`${query} her boyutta sığar`, async ({ page }) => {
        await serve(page, { get: () => ({}) })
        await page.goto(`/onizleme/mac?${query}`)
        await expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
        await expect(page.getByRole('main').getByRole('button').last()).toBeVisible()
        for (const size of [...phoneSizes, { width: 1280, height: 800 }]) await expectFits(page, size)
      })
    }
  })
}

test.describe('ağ', () => {
  test.use({ locale: 'tr-TR' })

  test('kayıp yanıtta aynı komut yinelenir, geciken eski görüntü ve kesinti hamleyi bozmaz', async ({ page }) => {
    const sent: Sent[] = []
    let reads = 0
    await serve(page, {
      get: () => { reads++; return { match: mine, rematch: null } },
      command: async (route, body) => {
        sent.push(body)
        // İlk zar isteğinin yanıtı ve ilk üç hamle denemesi kaybolur.
        if (body.type === 'roll' && sent.length > 1) return route.fulfill({ json: { match: rolled } })
        if (body.type === 'submitTurn' && sent.length > 5) {
          return route.fulfill({ json: { match: { ...rolled, revision: 6, state: { phase: 'roll', board: initialBoard, player: 'B' }, last: { type: 'turn', player: 'A', steps: [] } } } })
        }
        return route.abort()
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await expect(page.getByText('Sıra sende')).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Zar at' }).click()
    await expect(page.getByText('Oynanacak pulu seç')).toBeVisible({ timeout: 10_000 })
    expect(sent).toHaveLength(2)
    expect(sent[1]).toEqual(sent[0])
    expect(sent[0]).toEqual({ type: 'roll', commandId: expect.stringMatching(/^[0-9a-f-]{36}$/), expectedRevision: 4 })

    const before = reads
    await expect.poll(() => reads).toBeGreaterThan(before)
    await expect(page.getByText('Oynanacak pulu seç')).toBeVisible()

    const confirm = page.getByRole('button', { name: 'Hamleyi onayla' })
    const option = page.getByRole('group', { name: /^(Oynanabilir pullar|Gidilebilecek yerler|Nasıl oynansın\?)$/ }).getByRole('button').first()
    while (await option.isVisible()) await option.press('Enter')
    await confirm.click()
    await expect(page.getByText('Hamle gönderiliyor…')).toBeVisible()
    await expect(confirm).toBeDisabled()
    // Bütün denemeler kaybolunca taslak kalır, oyuncu aynı hamleyi yeniden onaylar.
    await expect(page.getByText('Bağlantı kurulamadı.')).toBeVisible({ timeout: 10_000 })
    await expect(confirm).toBeEnabled()
    await confirm.click()
    await expect(page.getByText('Sıra rakibinde')).toBeVisible()
    const turns = sent.filter(({ type }) => type === 'submitTurn')
    expect(turns).toHaveLength(4)
    expect(new Set(turns.slice(0, 3).map(({ commandId }) => commandId)).size).toBe(1)
    expect(turns[0]).toMatchObject({ expectedRevision: 5, steps: [expect.anything(), expect.anything()] })
  })

  test('süre dolunca ekran sunucudan karar ister ve sonucu gösterir', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: () => ({ match: { ...mine, remainingMs: 0 }, rematch: null }),
      command: (route, body) => {
        sent.push(body)
        return route.fulfill({ json: { match: { ...mine, revision: 5, remainingMs: null, ending: { winner: 'B', kind: 'mars', points: 2, reason: 'timeout' }, last: { type: 'timeout', player: 'A', kind: 'mars' } } } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await expect(page.getByRole('heading', { name: 'Kaybettin' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Süren doldu. Mars · 2 puan')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Zar at' })).toHaveCount(0)
    expect(sent).toEqual([{ type: 'checkTimeout', commandId: expect.any(String), expectedRevision: 4 }])
  })

  test('rövanş isteği beklerken tazelenir, rakip ayrılınca durur', async ({ page }) => {
    const votes: Sent[] = []
    await serve(page, {
      get: () => ({ match: mine, rematch: null }),
      vote: body => { votes.push(body); return { accepted: true, rival: votes.length < 3 ? 'undecided' : 'gone', matchId: null } },
    })
    await page.goto('/onizleme/mac?durum=sure&rakip=undecided')
    await page.getByRole('button', { name: 'Rövanş', exact: true }).click({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Yanıt bekleniyor…' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Rakip ayrıldı' })).toBeDisabled({ timeout: 10_000 })
    await page.waitForTimeout(2_500)
    expect(votes).toEqual([{ accept: true }, { accept: true }, { accept: true }])
  })
})
