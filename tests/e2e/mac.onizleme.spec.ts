import { expect, test, type Page, type Route } from '@playwright/test'
import { applyAction, initialBoard, legalTurns, type Action, type Die, type GameState } from '@/game'
import type { MatchEvent, MatchNews, MatchView, Rematch } from '@/play/match-view'
import { expectFits, phoneSizes, setHidden } from './yardimci'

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
    for (const query of ['durum=sira', 'durum=pas&koltuk=B', 'durum=toplama&koltuk=B', 'durum=sure&rakip=accepted', 'durum=teslim&rakip=gone', 'durum=sure&rakip=undecided']) {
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

test.describe('oyuncunun gördüğü', () => {
  test.use({ locale: 'tr-TR' })

  const status = (page: Page) => page.locator('main p[role=status]')
  const roll = (page: Page) => page.getByRole('button', { name: 'Zar at' })
  const open = async (page: Page, query: string) => {
    await serve(page, { get: () => ({ revision: 4, remainingMs: 60_000 } satisfies MatchNews) })
    await page.goto('/onizleme/mac?' + query)
    await expect(page.locator('main[data-surum="4"]')).toBeVisible({ timeout: 20_000 })
  }

  test('açılışın iki zarı ayrı renktedir, kazanan yeniden atmadan oynar', async ({ page }) => {
    await open(page, 'durum=acilis&koltuk=A')
    await expect(status(page)).toHaveText('6 ve 4 geldi. Büyük zar senin, sen başla')
    await expect(roll(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Hamleyi onayla' })).toBeDisabled()
    await expect(page.getByRole('group', { name: 'Oynanabilir pullar' })).toBeVisible()
  })

  test('açılışı kaybeden neden beklediğini okur ve zar atamaz', async ({ page }) => {
    await open(page, 'durum=acilis&koltuk=B')
    await expect(status(page)).toHaveText('6 ve 4 geldi. Büyük zar rakibinde, o başlıyor')
    await expect(roll(page)).toBeDisabled()
  })

  test('pas nedeniyle birlikte iki tarafta da yazar, kırık ve toplanan pullar sayıyla görünür', async ({ page }) => {
    await open(page, 'durum=pas&koltuk=A')
    await expect(status(page)).toContainText('Giriş kapalı, giremedin. Sıra rakibinde')
    await expect(page.getByRole('img', { name: '1 kırık' })).toHaveCount(1)
    await expect(roll(page)).toBeDisabled()
    await open(page, 'durum=pas&koltuk=B')
    await expect(status(page)).toContainText('Rakibin giremedi, sıra sende')
    await expect(roll(page)).toBeEnabled()
    await open(page, 'durum=toplama&koltuk=A')
    await expect(status(page)).toContainText('Rakibin 6-6 oynuyor')
    for (const name of ['7 pul toplandı', '6 pul toplandı']) await expect(page.getByRole('img', { name })).toBeVisible()
  })

  test('süre sunucununkiyle eşlenir, azalınca söylenir, arka plandan dönünce yenilenir', async ({ page }) => {
    let remainingMs = 17_500
    await serve(page, { get: () => ({ revision: 4, remainingMs } satisfies MatchNews) })
    await page.goto('/onizleme/mac?durum=sira')
    const timer = page.getByRole('timer')
    // Yerel sayaç, sunucunun yanıtı gelince düzelir ve arada kendisi işler.
    await expect(timer).toHaveText('0:17', { timeout: 20_000 })
    await expect(timer).toHaveAttribute('data-az', 'false')
    remainingMs = 14_000
    await expect(timer).toHaveText('0:13')
    await expect(timer).toHaveAttribute('data-az', 'true')
    await expect(page.getByText('Sürenin son 15 saniyesi')).toHaveCount(1)
    await setHidden(page, true)
    remainingMs = 3_000
    await page.waitForTimeout(500)
    await setHidden(page, false)
    await expect(timer).toHaveText(/^0:0[123]$/, { timeout: 2_000 })
  })

  test('teslim ayrı onay ister, vazgeçen oyuncu masada kalır', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: () => ({ revision: 4, remainingMs: 60_000 }),
      command: (route, body) => {
        sent.push(body)
        // Onay sırasında rakip oynadı. Teslim yeni sürümle bir kez daha sorulur.
        if (sent.length === 1) return route.fulfill({ status: 409, json: { hata: 'macDegisti', match: { ...rolled, state: { phase: 'roll', board: initialBoard, player: 'B' } } } })
        return route.fulfill({ json: { match: { ...mine, revision: 6, remainingMs: null, ending: { winner: 'B', kind: 'mars', points: 2, reason: 'resign' }, last: { type: 'resign', player: 'A', kind: 'mars' } } } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    const [menu, question] = [page.getByRole('dialog', { name: 'Maç menüsü' }), page.getByRole('dialog', { name: 'Teslim olacak mısın?' })]
    const ask = async () => {
      await page.getByRole('button', { name: 'Maç menüsü' }).click()
      await menu.getByRole('button', { name: 'Teslim ol' }).click()
    }
    await ask()
    await expect(menu).toBeHidden()
    await expect(question.getByText('Rakibin kazanır. Hiç pul toplamadığın için mars sayılır, 2 puan.')).toBeVisible()
    await question.getByRole('button', { name: 'Oyuna dön' }).click()
    await expect(question).toBeHidden()
    await page.waitForTimeout(500)
    expect(sent).toEqual([])

    await ask()
    await question.getByRole('button', { name: 'Teslim ol' }).click()
    await expect(page.getByRole('heading', { name: 'Kaybettin' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Teslim oldun. Mars · 2 puan')).toBeVisible()
    expect(sent.map(({ type, expectedRevision }) => [type, expectedRevision])).toEqual([['resign', 4], ['resign', 5]])
    expect(new Set(sent.map(({ commandId }) => commandId)).size).toBe(2)
    // Biten maçta teslim edilecek bir şey kalmaz.
    await page.getByRole('button', { name: 'Maç menüsü' }).click()
    await expect(menu.getByRole('button', { name: 'Teslim ol' })).toHaveCount(0)
  })

  test('lobiye çıkmak maçı bitirmez, sunucuya karar göndermez', async ({ page }) => {
    const sent: string[] = []
    await open(page, 'durum=sira')
    page.on('request', request => { if (request.method() !== 'GET') sent.push(request.url()) })
    await page.getByRole('button', { name: 'Maç menüsü' }).click()
    const leave = page.getByRole('button', { name: 'Lobiye dön' })
    await expect(leave).toHaveAccessibleDescription('Maç bitmez, süren işlemeye devam eder.')
    await leave.click()
    await expect(page).toHaveURL(/\/$/)
    expect(sent.filter(url => url.includes('/api/matches'))).toEqual([])
  })

  test('geciken yanıt zayıf bağlantı diye söylenir, ikinci komut gönderilmez', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: () => ({ revision: 4, remainingMs: 60_000 }),
      command: async (route, body) => {
        sent.push(body)
        await new Promise(resolve => setTimeout(resolve, 5_000))
        return route.fulfill({ json: { match: rolled } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await expect(page.locator('main[data-surum="4"]')).toBeVisible({ timeout: 20_000 })
    await roll(page).dblclick()
    await expect(roll(page)).toBeDisabled()
    await expect(page.getByText('Bağlantı zayıf, yanıt bekleniyor…')).toBeVisible({ timeout: 5_000 })
    await expect(page.locator('main[data-surum="5"]')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Bağlantı zayıf, yanıt bekleniyor…')).toHaveCount(0)
    expect(sent).toHaveLength(1)
  })
})

test.describe('ağ', () => {
  test.use({ locale: 'tr-TR' })

  const confirm = (page: Page) => page.getByRole('button', { name: 'Hamleyi onayla' })
  const option = (page: Page) => page.getByRole('group', { name: /^(Oynanabilir pullar|Gidilebilecek yerler|Nasıl oynansın\?)$/ }).getByRole('button').first()
  const at = (page: Page, revision: number) => expect(page.locator(`main[data-surum="${revision}"]`)).toBeVisible({ timeout: 20_000 })
  const unchanged = (revision: number): MatchNews => ({ revision, remainingMs: 60_000 })
  const played: MatchView = { ...rolled, revision: 6, state: { phase: 'roll', board: initialBoard, player: 'B' }, last: { type: 'turn', player: 'A', steps: [] } }

  test('kopan bağlantıda hamle aynı kimlikle bekler, yeni karar alınmaz, dönünce akıbeti sorulur', async ({ page }) => {
    const sent: Sent[] = []
    let down = false
    await serve(page, {
      // Geciken eski görüntü yeni ekranı geri götürmez.
      get: () => ({ match: mine, rematch: null }),
      command: (route, body) => {
        sent.push(body)
        // İlk zar isteğinin yanıtı kaybolur.
        if (sent.length === 1) return route.abort()
        return route.fulfill({ json: { match: body.type === 'roll' ? rolled : played } })
      },
    })
    // Son kaydedilen yol önce çalışır.
    await page.route('**/api/matches/onizleme**', route => (down ? route.abort() : route.fallback()))
    // Yanıtsız istekler de sayılsın diye ağ kesikken gidenler ayrıca tutulur.
    const tried: Sent[] = []
    page.on('request', request => { if (request.url().endsWith('/commands')) tried.push(request.postDataJSON() as Sent) })
    await page.goto('/onizleme/mac?durum=sira')
    await at(page, 4)
    await page.getByRole('button', { name: 'Zar at' }).click()
    await at(page, 5)
    expect(sent).toHaveLength(2)
    expect(sent[1]).toEqual(sent[0])
    expect(sent[0]).toEqual({ type: 'roll', commandId: expect.stringMatching(/^[0-9a-f-]{36}$/), expectedRevision: 4 })

    while (await option(page).isVisible()) await option(page).press('Enter')
    down = true
    await confirm(page).click()
    await expect(page.getByText('Bağlantı koptu, yeniden bağlanılıyor…')).toBeVisible({ timeout: 20_000 })
    await expect(confirm(page)).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Geri al' })).toBeDisabled()
    down = false
    await at(page, 6)
    await expect(page.getByText('Sıra rakibinde')).toBeVisible()
    const turns = tried.filter(({ type }) => type === 'submitTurn')
    expect(turns.length).toBeGreaterThan(2)
    expect(new Set(turns.map(turn => JSON.stringify(turn))).size).toBe(1)
    expect(turns[0]).toMatchObject({ expectedRevision: 5, steps: [expect.anything(), expect.anything()] })
  })

  test('yanıtı gelmeden yenilenen sayfa bekleyen komutu aynı kimlikle sorar', async ({ page }) => {
    const tried: Sent[] = []
    let down = true
    await serve(page, {
      get: () => unchanged(4),
      command: (route, body) => {
        tried.push(body)
        return down ? route.abort() : route.fulfill({ json: { match: rolled } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await at(page, 4)
    await page.getByRole('button', { name: 'Zar at' }).click()
    await expect.poll(() => tried.length).toBeGreaterThan(0)
    down = false
    await page.reload()
    await at(page, 5)
    expect(new Set(tried.map(({ commandId }) => commandId)).size).toBe(1)
    // Akıbeti belli olan komut unutulur.
    const settled = tried.length
    await page.reload()
    await at(page, 4)
    expect(tried).toHaveLength(settled)
  })

  test('sunucu üç kez hata verirse komut bırakılır ve oyuncuya söylenir', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: () => unchanged(4),
      command: (route, body) => {
        sent.push(body)
        return sent.length <= 3 ? route.fulfill({ status: 500, json: { hata: 'beklenmeyen' } }) : route.fulfill({ json: { match: rolled } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await at(page, 4)
    await page.getByRole('button', { name: 'Zar at' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Bir sorun çıktı' })).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Zar at', disabled: false }).click()
    await at(page, 5)
    expect(sent).toHaveLength(4)
    expect(new Set(sent.map(({ commandId }) => commandId)).size).toBe(2)
  })

  // B rakiptir. A'nın kararı bu oyuncunun ikinci cihazından gelmiştir.
  for (const [first, second, query] of [['B', 'A', 'rakip'], ['A', 'B', 'sira']] as const) test(`geride kalan açık ekran ${first} ile başlayan sürümleri sırayla ve takılmadan oynatır`, async ({ page }) => {
    const start: GameState = { phase: 'roll', board: initialBoard, player: first }
    const waiting: MatchView = { ...mine, state: start, last: { type: 'turn', player: second, steps: [] } }
    const events: MatchEvent[] = [{ type: 'roll', player: first, dice: [6, 4] }]
    events.push({ type: 'turn', player: first, steps: legalTurns(initialBoard, first, [6, 4])[0]! }, { type: 'roll', player: second, dice: [5, 2] })
    const state = events.reduce<GameState>((now, event) => {
      const result = applyAction(now, event as Action)
      if (!result.ok) throw new Error('kayıt bozuk')
      return result.state
    }, start)
    let news: MatchNews = unchanged(4)
    await serve(page, { get: () => news })
    await page.goto('/onizleme/mac?durum=' + query)
    await at(page, 4)
    await page.evaluate(() => {
      const main = document.querySelector('main')!
      const seen: [string, number][] = Object.assign(window, { surumler: [] as [string, number][] }).surumler
      new MutationObserver(() => { if (main.dataset.surum) seen.push([main.dataset.surum, Math.round(performance.now())]) }).observe(main, { attributes: true, attributeFilter: ['data-surum'] })
    })
    news = { revision: 7, remainingMs: 60_000, events, match: { ...waiting, revision: 7, state, last: events[2]!, roll: { id: 7, dice: [5, 2], colors: [second, second] } } }
    await at(page, 7)
    const seen = await page.evaluate(() => (window as unknown as { surumler: [string, number][] }).surumler)
    expect(seen.map(([revision]) => revision)).toEqual(['5', '6', '7'])
  })

  test('açık ekran rakibin atışını oynatır, arka plandan dönen ekran geçmişi oynatmaz', async ({ page }) => {
    const waiting: MatchView = { ...mine, state: { phase: 'roll', board: initialBoard, player: 'B' }, last: { type: 'turn', player: 'A', steps: [] } }
    const throws = (revision: number, dice: [Die, Die]): MatchView => ({
      ...waiting, revision, state: { phase: 'move', board: initialBoard, player: 'B', dice }, last: { type: 'roll', player: 'B', dice }, roll: { id: revision, dice, colors: ['B', 'B'] },
    })
    let now: MatchView = waiting
    let reads = 0
    await serve(page, {
      get: () => {
        reads++
        return { revision: now.revision, remainingMs: 60_000, match: now } satisfies MatchNews
      },
    })
    await page.goto('/onizleme/mac?durum=rakip')
    await at(page, 4)
    // Durum satırının gösterdiği her metin tutulur.
    await page.evaluate(() => {
      const seen: string[] = Object.assign(window, { gorulen: [] as string[] }).gorulen
      new MutationObserver(() => seen.push(document.querySelector('main p[role=status]')?.textContent ?? '')).observe(document.querySelector('main')!, { subtree: true, childList: true, characterData: true })
    })
    const seen = () => page.evaluate(() => (window as unknown as { gorulen: string[] }).gorulen.splice(0).join('|'))
    now = throws(5, [6, 4])
    await at(page, 5)
    expect(await seen()).toContain('Zarlar atılıyor')

    await setHidden(page, true)
    const before = reads
    now = throws(9, [2, 1])
    await page.waitForTimeout(4_000)
    expect(reads).toBe(before)
    await setHidden(page, false)
    await at(page, 9)
    expect(await seen()).not.toContain('Zarlar atılıyor')
    await expect(page.getByText('2 ve 1 geldi')).toHaveCount(1)
    expect(reads - before).toBeLessThanOrEqual(2)
  })

  test('süre dolunca ekran sunucudan bir kez karar ister ve sonucu gösterir', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: () => ({ revision: 4, remainingMs: 0 } satisfies MatchNews),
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

  test('komuttan sonra gelen eski yanıt ne ekranı geri alır ne de süre denetimi ister', async ({ page }) => {
    const sent: Sent[] = []
    let hold = false
    await page.route('**/api/matches/onizleme**', async route => {
      const request = route.request()
      if (request.method() !== 'GET') {
        sent.push(request.postDataJSON() as Sent)
        return route.fulfill({ json: { match: rolled } })
      }
      if (hold) await new Promise(resolve => setTimeout(resolve, 1_500))
      return route.fulfill({ json: { revision: 4, remainingMs: hold ? 0 : 60_000 } satisfies MatchNews })
    })
    await page.goto('/onizleme/mac?durum=sira')
    await at(page, 4)
    await page.waitForTimeout(1_100)
    hold = true
    const asked = page.waitForRequest(request => request.method() === 'GET' && request.url().includes('after=4'))
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await asked
    const late = page.waitForResponse(response => response.url().includes('after=4'))
    await page.getByRole('button', { name: 'Zar at' }).click()
    await late
    await page.waitForTimeout(500)
    await at(page, 5)
    expect(sent.map(({ type }) => type)).toEqual(['roll'])
    await expect(page.getByRole('timer')).not.toHaveText('0:00')
  })

  test('rövanş isteği beklerken tazelenir, rakip ayrılınca durur', async ({ page }) => {
    const votes: Sent[] = []
    await serve(page, {
      get: () => ({ revision: 4, remainingMs: null, rematch: { accepted: true, rival: 'undecided', matchId: null } } satisfies MatchNews),
      vote: body => { votes.push(body); return { accepted: true, rival: votes.length < 3 ? 'undecided' : 'gone', matchId: null } },
    })
    await page.goto('/onizleme/mac?durum=sure&rakip=undecided')
    await page.getByRole('button', { name: 'Rövanş', exact: true }).click({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Yanıt bekleniyor…' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Rakip ayrıldı' })).toBeDisabled({ timeout: 15_000 })
    await page.waitForTimeout(5_000)
    expect(votes).toEqual([{ accept: true }, { accept: true }, { accept: true }])
  })
})
