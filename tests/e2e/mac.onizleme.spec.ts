import { expect, test, type Locator, type Page, type Route } from '@playwright/test'
import { applyAction, initialBoard, legalTurns, type Action, type Die, type GameState } from '@/game'
import { soz } from '@/i18n/messages/soz'
import type { MatchEvent, MatchNews, MatchView, Rematch, Say, Standings } from '@/play/match-view'
import { sayIds, type SayId } from '@/says'
import { expectFits, phoneSizes, screenSizes, setHidden } from './yardimci'

// Sunucunun yanıtını test verir, ekranın ağ kesintisi ve gecikmedeki davranışı ölçülür.
const plain = { frame: null, effect: null, checkers: null, dice: null, board: null } as const
const players = { A: { name: 'Işıl', avatar: 'tilki', ...plain }, B: { name: 'Kaptan', avatar: 'kaptan', ...plain } } as const
const mine: MatchView = {
  id: 'onizleme', revision: 4, seat: 'A', players, ending: null, remainingMs: 60_000,
  state: { phase: 'roll', board: initialBoard, player: 'A' }, last: { type: 'turn', player: 'B', steps: [] }, roll: { id: 3, dice: [5, 3], colors: ['B', 'B'] },
  base: { A: 1_250, B: 340 }, scores: { A: { points: 0, gold: 0 }, B: { points: 0, gold: 0 } }, treats: [], says: [],
}
const rolled: MatchView = {
  ...mine, revision: 5, state: { phase: 'move', board: initialBoard, player: 'A', dice: [3, 1] },
  last: { type: 'roll', player: 'A', dice: [3, 1] }, roll: { id: 5, dice: [3, 1], colors: ['A', 'A'] },
}
type Sent = Record<string, unknown>

async function serve(page: Page, routes: { get: () => object; command?: (route: Route, body: Sent) => Promise<void>; vote?: (body: Sent) => Rematch; players?: (route: Route) => Promise<void> }) {
  await page.route('**/api/matches/onizleme**', async route => {
    const request = route.request()
    if (routes.players && request.url().endsWith('/players')) return routes.players(route)
    if (request.method() === 'GET') return route.fulfill({ json: routes.get() })
    const body = request.postDataJSON() as Sent
    if (request.url().endsWith('/rematch')) return route.fulfill({ json: { rematch: routes.vote!(body) } })
    return routes.command!(route, body)
  })
}

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })
    for (const query of ['durum=sira', 'durum=pas&koltuk=B', 'durum=toplama&koltuk=B', 'durum=sure&rakip=accepted', 'durum=teslim&rakip=gone', 'durum=sure&rakip=undecided', 'durum=katmerli', 'durum=sira&ikram=8']) {
      test(`${query} her boyutta sığar`, async ({ page }) => {
        await serve(page, { get: () => ({}) })
        await page.goto(`/onizleme/mac?${query}`)
        await expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
        await expect(page.getByRole('main').getByRole('button').last()).toBeVisible()
        for (const size of screenSizes) await expectFits(page, size)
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
    await expect(question.getByText('Rakibin kazanır. Hiç pul toplamadığın için mars sayılır.')).toBeVisible()
    await question.getByRole('button', { name: 'Oyuna dön' }).click()
    await expect(question).toBeHidden()
    await page.waitForTimeout(500)
    expect(sent).toEqual([])

    await ask()
    await question.getByRole('button', { name: 'Teslim ol' }).click()
    await expect(page.getByRole('heading', { name: 'Kaybettin' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Teslim oldun. Mars · Kısa maç, ödül yok')).toBeVisible()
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
    await expect(page.getByText('Süren doldu. Mars · Kısa maç, ödül yok')).toBeVisible()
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

test.describe('ikram ve kazanç', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

  const at = (page: Page, revision: number) => expect(page.locator(`main[data-surum="${revision}"]`)).toBeVisible({ timeout: 20_000 })
  const news = (page: Page) => page.locator('main div[aria-live][data-acik]')
  const menu = (page: Page) => page.getByRole('dialog', { name: 'Masaya ikram söyle' })
  const openMenu = (page: Page) => page.getByRole('button', { name: 'Masaya ikram söyle' }).click()
  const quiet = () => ({ revision: 4, remainingMs: 60_000 })

  test('ikram altınla söylenir, yanıtsız kalan sipariş aynı kimlikle yinelenir', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: quiet,
      command: (route, body) => {
        expect(new URL(route.request().url()).pathname).toBe('/api/matches/onizleme/treats')
        sent.push(body)
        return sent.length === 1 ? route.abort() : route.fulfill({ json: { treats: [{ seat: 'A', slot: 0, item: 'baklava', gift: false, no: 1 }], gold: 10 } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await at(page, 4)
    await openMenu(page)
    await expect(menu(page).getByText('40 altın', { exact: true })).toBeVisible()
    await menu(page).getByRole('button', { name: 'Baklava, 30 altın' }).click()
    const order = menu(page).getByRole('button', { name: 'Baklava söyle, 30 altın' })
    await order.click()
    await expect(menu(page).getByRole('status')).toContainText(/bağlan/i)
    await order.click()
    // Kutu kapanır, masaya inen ikram yazıyla da söylenir.
    await expect(menu(page)).toHaveCount(0)
    await expect(news(page)).toHaveText('Baklava masada')
    expect(sent).toEqual([{ commandId: expect.any(String), item: 'baklava', to: 'me' }, sent[0]])

    await openMenu(page)
    await menu(page).getByRole('button', { name: 'Çay, 10 altın' }).click()
    await expect(menu(page).getByRole('button', { name: 'Çay söyle, 10 altın' })).toBeEnabled()
    await menu(page).getByRole('button', { name: 'Semaver, 50 altın' }).click()
    await expect(menu(page).getByRole('status')).toContainText('40 altın daha gerekiyor')
    await expect(menu(page).getByRole('button', { name: 'Semaver söyle, 50 altın' })).toBeDisabled()
  })

  test('yer dolunca en eski ikram kalkar, nargile yerini ayrı tutar, biten maçta düğme kalkar', async ({ page }) => {
    // Üç tabak dolu ve sırası karışık: en eskisi ortadaki yerde duran lokum.
    const full = [{ slot: 0, item: 'cay', no: 4 }, { slot: 1, item: 'lokum', no: 2 }, { slot: 2, item: 'kahve', no: 3 }].map(treat => ({ ...treat, seat: 'A', gift: false }))
    await serve(page, {
      get: () => ({ ...quiet(), treats: full }),
      command: (route, { item }) => route.fulfill({ json: { treats: [full[0], full[2], { seat: 'A', slot: 1, item, gift: false, no: 5 }], gold: 470 } }),
    })
    await page.goto('/onizleme/mac?durum=sira&altin=500')
    await at(page, 4)
    // Sayfa ikramları ilk sorguda öğrenir.
    await expect(news(page)).toHaveText(/masada$/, { timeout: 15_000 })
    await openMenu(page)
    await menu(page).getByRole('button', { name: 'Çift elmalı nargile, 60 altın' }).click()
    await expect(menu(page).getByRole('status')).toHaveText('Nargilenin yeri ayrıdır, öbür ikramlara dokunmaz.')
    await menu(page).getByRole('button', { name: 'Baklava, 30 altın' }).click()
    await expect(menu(page).getByRole('status')).toHaveText('Yer dolu. En eski ikram kalkar: Lokum')
    await menu(page).getByRole('button', { name: 'Baklava söyle, 30 altın' }).click()
    await expect(menu(page)).toHaveCount(0)
    await expect(news(page)).toHaveText('Baklava masada')
    await page.goto('/onizleme/mac?durum=sure&ikram=8')
    await at(page, 40)
    await expect(page.getByRole('button', { name: 'Masaya ikram söyle' })).toHaveCount(0)
  })

  test('işaret kutusuyla ikram rakibe gider, sonraki sipariş yeniden kendi önüne iner', async ({ page }) => {
    const sent: Sent[] = []
    await serve(page, {
      get: quiet,
      command: (route, body) => {
        sent.push(body)
        return route.fulfill({ json: { treats: [{ seat: 'B', slot: 0, item: 'cay', gift: true, no: 1 }], gold: 30 } })
      },
    })
    await page.goto('/onizleme/mac?durum=sira')
    await at(page, 4)
    await openMenu(page)
    const box = menu(page).getByRole('checkbox', { name: /^Karşındakine gönder/ })
    await box.check()
    await menu(page).getByRole('button', { name: 'Çay, 10 altın' }).click()
    await menu(page).getByRole('button', { name: 'Çay gönder, 10 altın' }).click()
    await expect(news(page)).toHaveText('Rakibine gönderdin: Çay')
    expect(sent).toEqual([{ commandId: expect.any(String), item: 'cay', to: 'rival' }])
    await openMenu(page)
    await expect(box).not.toBeChecked()
  })

  test('rakibin ikramı ve hediyesi maç ilerlemeden gelir, kimden geldiği yazar', async ({ page }) => {
    const asked: (string | null)[] = []
    let served: NonNullable<MatchNews['treats']> = []
    await page.route('**/api/matches/onizleme**', route => {
      asked.push(new URL(route.request().url()).searchParams.get('ikram'))
      return route.fulfill({ json: { ...quiet(), ...(served.length > 0 && { treats: served }) } satisfies MatchNews })
    })
    await page.goto('/onizleme/mac?durum=rakip')
    await at(page, 4)
    const own = { seat: 'B', slot: 0, item: 'kahve', gift: false, no: 1 } as const
    served = [own]
    await expect(news(page)).toHaveText('Rakibin söyledi: Türk kahvesi', { timeout: 15_000 })
    await at(page, 4)
    // Haber okunduktan sonra kalkar, sonraki sorgu sipariş sayısını taşır.
    await expect(news(page)).toHaveText('', { timeout: 8_000 })
    expect(asked[0]).toBe('0')
    await expect.poll(() => asked.at(-1), { timeout: 10_000 }).toBe('1')
    served = [own, { seat: 'A', slot: 3, item: 'nargile-nane', gift: true, no: 2 }]
    await expect(news(page)).toHaveText(/^Rakibinden sana: /, { timeout: 15_000 })
  })

  test('çift zarın puanı zarlar durunca eklenir, kazanan ve kaybeden maç ödülünü okur', async ({ page }) => {
    const double: MatchView = {
      ...mine, revision: 5, state: { phase: 'move', board: initialBoard, player: 'B', dice: [4, 4] }, last: { type: 'roll', player: 'B', dice: [4, 4] },
      roll: { id: 5, dice: [4, 4], colors: ['B', 'B'] }, base: { A: 1_250, B: 13_480 }, scores: { A: { points: 24, gold: 0 }, B: { points: 16, gold: 0 } },
    }
    let thrown = false
    await serve(page, { get: () => (thrown ? { revision: 5, remainingMs: 60_000, match: double, events: [{ type: 'roll', player: 'B', dice: [4, 4] }] } : quiet()) })
    await page.goto('/onizleme/mac?durum=rakip')
    await at(page, 4)
    const rival = page.locator('main header')
    // Adın yanındaki puan geneldir: maçtan önceki birikim ve bu maçta kazanılan.
    await expect(rival.getByRole('img', { name: '13.491 puan' })).toBeVisible()
    await expect(page.locator('main section').getByRole('img', { name: '1.274 puan' })).toBeVisible()
    thrown = true
    await expect(news(page)).toHaveText('Rakibin: Çift zar +5', { timeout: 15_000 })
    await expect(rival.getByRole('img', { name: '13.496 puan' })).toBeVisible()

    thrown = false
    for (const [query, text] of [
      ['durum=sure', 'Rakibin süresi doldu. Mars · 131 puan · 100 altın'],
      ['durum=sure&koltuk=B', 'Süren doldu. Mars · 42 puan'],
      ['durum=katmerli', 'Katmerli mars · 214 puan · 150 altın'],
      ['durum=teslim&koltuk=B', 'Rakibin teslim oldu. Normal bitiş · Kısa maç, ödül yok'],
    ] as const) {
      await page.goto(`/onizleme/mac?${query}`)
      await expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
      await expect(page.locator('main p[role=status]')).toHaveText(new RegExp(`(^|\\. )${text}$`), { timeout: 20_000 })
    }
    // Kısa maçın kazancı genel puana eklenmez.
    await expect(page.locator('main section').getByRole('img', { name: '13.480 puan' })).toBeVisible()
  })
})

/** İki koltuğun sözlerini tutan sunucu. Ekranın bildiği sayı değişmediyse yanıt sözsüzdür. */
async function talkative(page: Page, answer?: (route: Route) => Promise<void>) {
  const says: Partial<Record<'A' | 'B', Say>> = {}
  const sent: Sent[] = []
  const say = (seat: 'A' | 'B', id: SayId, ageMs = 0) => { says[seat] = { seat, say: id, no: (says[seat]?.no ?? 0) + 1, ageMs } }
  await serve(page, {
    get: () => ({ revision: 4, remainingMs: 60_000, says: Object.values(says) }),
    command: async (route, body) => {
      expect(new URL(route.request().url()).pathname).toBe('/api/matches/onizleme/says')
      sent.push(body)
      if (answer) return answer(route)
      say('A', body.say as SayId)
      return route.fulfill({ json: { says: Object.values(says) } })
    },
  })
  return { sent, say, all: () => Object.values(says) }
}
const bubble = (page: Page, side: 'sen' | 'rakip') => page.locator(`[data-taraf="${side}"] [data-soz]`)
const portrait = (page: Page, side: 'sen' | 'rakip') => page.locator(`:has(> [data-taraf="${side}"]) > button`)
const ready = (page: Page) => expect(page.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
const middle = async (target: Locator) => { const { x, y, width, height } = (await target.boundingBox())!; return { x: x + width / 2, y: y + height / 2, top: y, bottom: y + height, left: x, right: x + width } }

test.describe('hazır söz', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })
  const opener = (page: Page) => page.getByRole('button', { name: 'Söz gönder' })
  const box = (page: Page) => page.getByRole('group', { name: 'Hazır sözler ve ifadeler' })

  test('zar düğmesinin sol üstünden açılır, seçilen söz kendi avatarının üstünde çıkar, yenisi beş saniye bekler', async ({ page }) => {
    const { sent } = await talkative(page)
    await page.goto('/onizleme/mac?durum=sira')
    await ready(page)
    const [talk, roll] = [await middle(opener(page)), await middle(page.getByRole('button', { name: 'Zar at' }))]
    expect(talk.bottom).toBeLessThan(roll.top)
    expect(talk.x).toBeLessThan(roll.x)

    await opener(page).click()
    await expect(box(page).getByRole('button')).toHaveCount(sayIds.length)
    await box(page).getByRole('button', { name: 'Güzel hamle!' }).click()
    await expect(box(page)).toHaveCount(0)
    await expect(bubble(page, 'sen')).toHaveText('Sen: Güzel hamle!')
    expect(sent).toEqual([{ say: 'guzel-hamle' }])
    const avatar = await middle(portrait(page, 'sen'))
    const own = await middle(bubble(page, 'sen'))
    expect(own.bottom).toBeLessThanOrEqual(avatar.top + 2)
    expect(own.left).toBeLessThan(avatar.x)
    expect(own.right).toBeGreaterThan(avatar.x)

    // Beklerken düğme odakta kalır ama kutuyu açmaz.
    const waiting = page.getByRole('button', { name: 'Yeni söz için biraz bekle' })
    await expect(waiting).toHaveAttribute('aria-disabled', 'true')
    await expect(waiting).toBeFocused()
    await waiting.click({ force: true })
    await expect(box(page)).toHaveCount(0)
    await expect(opener(page)).toHaveAttribute('aria-disabled', 'false', { timeout: 7_000 })
    await expect(bubble(page, 'sen')).toHaveCount(0)
    await opener(page).click()
    await box(page).getByRole('button', { name: 'Alkış' }).click()
    await expect(bubble(page, 'sen').getByRole('img', { name: 'Alkış' })).toBeVisible()
    expect(sent).toHaveLength(2)
  })

  test('rakibin sözü fotoğrafının ve adının altında bir kez çıkar, eskisi yeniden konuşmaz', async ({ page }) => {
    const { say } = await talkative(page)
    await page.goto('/onizleme/mac?durum=rakip')
    await ready(page)
    say('B', 'ates')
    await expect(bubble(page, 'rakip').getByRole('img', { name: 'Ateş' })).toBeVisible({ timeout: 15_000 })
    const avatar = await middle(portrait(page, 'rakip'))
    const theirs = await middle(bubble(page, 'rakip'))
    expect(theirs.top).toBeGreaterThanOrEqual(avatar.bottom - 2)
    expect(theirs.left).toBeLessThan(avatar.x)
    await expect(bubble(page, 'rakip')).toHaveCount(0, { timeout: 8_000 })

    // Ağ uzun süre kesikken söylenen söz sonradan balon açmaz, ardından gelen açar.
    say('B', 'selam', 60_000)
    await page.waitForResponse(response => response.url().includes('soz='), { timeout: 15_000 })
    await page.waitForResponse(response => response.url().includes('soz=2'), { timeout: 15_000 })
    await expect(bubble(page, 'rakip')).toHaveCount(0)
    say('B', 'eyvah')
    await expect(bubble(page, 'rakip')).toHaveText('Rakibin: Eyvah!', { timeout: 15_000 })
  })

  test('dışına dokununca ve Escape ile kapanır, yenilenen sayfada bekleme sürer', async ({ page }) => {
    await talkative(page)
    await page.goto('/onizleme/mac?durum=sira')
    await ready(page)
    await opener(page).click()
    await page.keyboard.press('Escape')
    await expect(box(page)).toHaveCount(0)
    await expect(opener(page)).toBeFocused()
    await opener(page).click()
    await page.locator('canvas').click({ position: { x: 200, y: 60 } })
    await expect(box(page)).toHaveCount(0)

    await page.goto('/onizleme/mac?durum=sira&soz=1000')
    await expect(page.getByRole('button', { name: 'Yeni söz için biraz bekle' })).toBeVisible()
    await expect(bubble(page, 'sen')).toHaveCount(0)
    await expect(opener(page)).toBeVisible({ timeout: 8_000 })
  })

  test('sunucu erken bulursa kalan süre düğmede, bağlantı hatası yazıyla görünür', async ({ page }) => {
    const answers = [
      (route: Route) => route.fulfill({ status: 429, headers: { 'retry-after': '3' }, json: { hata: 'sozErken', saniye: 3 } }),
      (route: Route) => route.abort(),
    ]
    const { sent } = await talkative(page, route => answers[sent.length - 1]!(route))
    await page.goto('/onizleme/mac?durum=sira')
    await ready(page)
    await opener(page).click()
    await box(page).getByRole('button', { name: 'Selam!' }).click()
    await expect(page.getByRole('button', { name: 'Yeni söz için biraz bekle' })).toHaveText('3')
    await expect(bubble(page, 'sen')).toHaveCount(0)
    await opener(page).click({ timeout: 7_000 })
    await box(page).getByRole('button', { name: 'Selam!' }).click()
    await expect(page.getByText(/bağlan/i).first()).toBeVisible()
    await expect(opener(page)).toHaveAttribute('aria-disabled', 'false')
  })

  test('azaltılmış harekette ifade durağan çizimiyle gelir, balon oynamaz', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await talkative(page)
    await page.goto('/onizleme/mac?durum=sira')
    await ready(page)
    await opener(page).click()
    await box(page).getByRole('button', { name: 'Kahkaha' }).click()
    const picture = bubble(page, 'sen').getByRole('img', { name: 'Kahkaha' })
    await expect(picture).toBeVisible()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/\/says\/kahkaha-sabit\.svg$/)
    expect(await bubble(page, 'sen').evaluate(element => getComputedStyle(element).animationName)).toBe('none')
  })
})

for (const locale of ['tr-TR', 'ru-RU'] as const) {
  test.describe(`söz kutusu ${locale}`, () => {
    test.use({ locale })
    const text = soz[locale === 'tr-TR' ? 'tr' : 'ru']

    for (const size of screenSizes) {
      const label = `${size.width}×${size.height}`
      test(`${label} ekrana sığar, balonlar profilleri örtmez`, async ({ page }) => {
        await page.setViewportSize(size)
        // Şişme oynamaz, ölçü son halinindir.
        await page.emulateMedia({ reducedMotion: 'reduce' })
        // Rakibin sözü aynı yanıtla gelir, iki balon birlikte ölçülür.
        const table = await talkative(page, route => {
          table.say('A', 'ne-zar')
          table.say('B', 'dusuneyim')
          return route.fulfill({ json: { says: table.all() } })
        })
        await page.goto('/onizleme/mac?durum=hamle')
        await ready(page)
        await page.getByRole('button', { name: text.dugme }).click()
        const box = page.getByRole('group', { name: text.kutu })
        const edges = await middle(box)
        expect([edges.left >= 0, edges.top >= 0, edges.right <= size.width, edges.bottom <= size.height]).toEqual([true, true, true, true])
        expect(await box.evaluate(element => element.scrollHeight - element.clientHeight), 'kutu içinde kaydırma').toBe(0)
        const small = await box.getByRole('button').evaluateAll(buttons => (buttons as HTMLElement[]).filter(button => button.offsetWidth < 44 || button.offsetHeight < 44 || button.scrollWidth > button.clientWidth).map(button => button.textContent))
        expect(small).toEqual([])
        await box.getByRole('button', { name: text['ne-zar'] }).click()
        await Promise.all((['sen', 'rakip'] as const).map(side => expect(bubble(page, side)).toBeVisible()))
        const [own, theirs, ...avatars] = await Promise.all([bubble(page, 'sen'), bubble(page, 'rakip'), portrait(page, 'sen'), portrait(page, 'rakip')].map(middle))
        for (const said of [own!, theirs!]) {
          expect(said.left >= 0 && said.top >= 0 && said.right <= size.width).toBe(true)
          for (const { x, y } of avatars) expect(x > said.left && x < said.right && y > said.top && y < said.bottom).toBe(false)
        }
        expect(own!.top >= theirs!.bottom || own!.bottom <= theirs!.top, 'balonlar üst üste').toBe(true)
        await expectFits(page, size)
      })
    }
  })
}

const standings: Standings = {
  A: { rank: 12, points: 1_840, played: 41, won: 23, recent: [true, false, true, true, false] },
  B: { rank: null, points: 0, played: 2, won: 0, recent: [false, false] },
}

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(`oyuncu profilleri ${locale}`, () => {
    test.use({ locale })

    test('kutu telefonda sığar', async ({ page }) => {
      await serve(page, { get: () => ({ revision: 4, remainingMs: 60_000 }), players: async route => route.fulfill({ json: { standings } }) })
      await page.goto('/onizleme/mac?durum=sira')
      await page.locator('main header button[aria-haspopup]').first().click()
      const box = page.getByRole('dialog', { name: /^(Oyuncular|Игроки)$/ })
      await expect(box.getByText('41', { exact: true })).toBeVisible()
      for (const size of phoneSizes) {
        await page.setViewportSize(size)
        const over = await box.evaluate(dialog => Math.max(...[dialog, ...dialog.querySelectorAll('li, dl, dl > div')].map(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)))
        expect(over, JSON.stringify(size)).toBeLessThanOrEqual(0)
        await expect(box.getByRole('button').last()).toBeInViewport({ ratio: 1 })
        for (const recent of await box.locator('ol').all()) await expect(recent, JSON.stringify(size)).toBeInViewport({ ratio: 1 })
      }
    })
  })
}

test.describe('oyuncu profilleri', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

  const box = (page: Page) => page.getByRole('dialog', { name: 'Oyuncular' })
  const opener = (page: Page, name: string) => page.getByRole('button', { name: `Oyuncu profillerini aç, ${name}` })
  const sides = (page: Page) => box(page).getByRole('list').first().locator('> li')

  test('iki avatar da aynı kutuyu açar, puan ve son beş maç iki oyuncu için yazar', async ({ page }) => {
    await serve(page, { get: () => ({ revision: 4, remainingMs: 60_000 }), players: async route => route.fulfill({ json: { standings } }) })
    await page.goto('/onizleme/mac?durum=sira')
    for (const name of ['Işıl Щукина', 'Kaptan Барбаросса']) {
      await opener(page, name).click()
      const [own, rival] = [sides(page).nth(0), sides(page).nth(1)]
      await expect(own).toContainText('Işıl Щукина')
      await expect(own).toContainText('1.274 puan')
      await expect(own.locator('dl')).toHaveText('Sıralama12Maçlar41Galibiyet23')
      await expect(own.locator('ol b')).toHaveText(['W', 'L', 'W', 'W', 'L'])
      await expect(own.locator('ol').getByText('Mağlubiyet')).toHaveCount(2)
      await expect(rival).toContainText('13.491 puan')
      await expect(rival.locator('dl')).toHaveText('Sıralama–Maçlar2Galibiyet0')
      await expect(rival.locator('ol b')).toHaveText(['L', 'L'])
      await box(page).getByRole('button', { name: 'Kapat' }).click()
      await expect(box(page)).toHaveCount(0)
      await expect(opener(page, name)).toBeFocused()
    }
  })

  test('karne okunamazsa ad ve puan kalır, yeniden denenir', async ({ page }) => {
    let down = true
    await serve(page, { get: () => ({ revision: 4, remainingMs: 60_000 }), players: async route => (down ? route.abort() : route.fulfill({ json: { standings } })) })
    await page.goto('/onizleme/mac?durum=sira')
    await opener(page, 'Kaptan Барбаросса').click()
    await expect(box(page).getByRole('button', { name: 'Tekrar dene' })).toBeVisible()
    await expect(sides(page).nth(1)).toContainText('13.491 puan')
    down = false
    await box(page).getByRole('button', { name: 'Tekrar dene' }).click()
    await expect(sides(page).nth(0)).toContainText('41')
    await expect(box(page).getByRole('button', { name: 'Tekrar dene' })).toHaveCount(0)
  })
})
