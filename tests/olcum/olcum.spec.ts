import { randomUUID } from 'node:crypto'
import { cpus } from 'node:os'
import { chromium, expect, test, type Browser, type Page } from '@playwright/test'
import { legalTurns } from '@/game'
import type { MatchView } from '@/play/match-view'
import { setHidden } from '../e2e/yardimci'
import { advance, command, expectSynced, newPair, readMatch, seatAt, type Account } from '../e2e-db/masa'
import { fakeAbly } from '../e2e-db/sahte-ably'
import { byWidth, intervals, percentile, recordFrames, report, spread, takeFrames, watchTransfer, type Frame } from './yardimci'

test.describe.configure({ timeout: 120_000 })
const opening = [{ type: 'opening', dice: { A: 6, B: 1 } }] as const
const provider = (baseURL: string) => baseURL.replace(/\d+$/, port => String(Number(port) + 1))
const LATENCY_MS = 45_000
const environment = { islemci: cpus()[0]!.model, isletim: process.platform }

/** Aynı sunucuya bağlı iki oyuncu. İlk sayfa ölçülendir. */
async function pair(browser: Browser, baseURL: string, live: boolean) {
  const open = async (locale: string) => (await browser.newContext({ ...test.info().project.use, locale, baseURL, serviceWorkers: 'block' })).newPage()
  const pages = [await open('tr-TR'), await open('ru-RU')] as const
  if (live) await Promise.all(pages.map(page => fakeAbly(page)))
  const people = await newPair(...pages)
  return { pages, people }
}
const cold = async (browser: Browser, from: Page, baseURL: string) =>
  (await browser.newContext({ ...test.info().project.use, baseURL, serviceWorkers: 'block', storageState: await from.context().storageState() })).newPage()

test('aktarım · giriş ve masa', async ({ browser, baseURL }) => {
  const guest = await (await browser.newContext({ ...test.info().project.use, baseURL: baseURL!, serviceWorkers: 'block' })).newPage()
  const login = await watchTransfer(guest)
  await guest.goto('/', { waitUntil: 'networkidle' })
  const { pages, people } = await pair(browser, baseURL!, false)
  const id = await seatAt(pages, people, opening)
  const page = await cold(browser, pages[0], baseURL!)
  const table = await watchTransfer(page)
  await page.goto(`/mac/${id}`)
  await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 30_000 })
  await page.waitForTimeout(1500)
  report('aktarim', { giris: await login(), masa: await table(), not: 'next start gzip, soğuk önbellek' })
})

/** Rakip ve oyuncu sunucudan oynar, ölçülen ekran her atışı ve hamleyi oynatır. */
async function play(page: Page, id: string, players: { A: Page; B: Page }, decisions: number) {
  for (let i = 0; i < decisions; i++) {
    const { state } = (await readMatch(players.A, id)).match
    if (state.phase === 'over') return
    await advance(id, players, 1)
    await page.waitForTimeout(state.phase === 'roll' ? 1500 : 900)
  }
}

for (const { name, args, rates } of [
  { name: 'ekran kartı', args: process.platform === 'darwin' ? ['--use-angle=metal'] : [], rates: [1, 4, 6] },
  { name: 'yazılım çizici', args: ['--use-angle=swiftshader'], rates: [1] },
]) test(`kare süreleri · ${name}`, async ({ baseURL }) => {
  const browser = await chromium.launch({ args })
  const root = provider(baseURL!)
  const { pages, people } = await pair(browser, root, true)
  const results: Record<string, unknown> = { ...environment, cizici: name }
  for (const rate of rates) {
    const id = await seatAt(pages, people, opening).catch(() => null)
    if (!id) throw new Error('Maç açılamadı')
    const page = await cold(browser, pages[0], root)
    await fakeAbly(page)
    await recordFrames(page)
    await page.goto(`/mac/${id}`)
    await expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 60_000 })
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate })
    // Tanıtım ve açılış atışı bitene kadar beklenir, sonra iki saniye boşta sayılır.
    const warmup: Frame[] = []
    const drawn = async () => { const { frames } = await takeFrames(page); warmup.push(...frames); return frames.length }
    await expect.poll(async () => { await drawn(); await page.waitForTimeout(3500); return drawn() }, { timeout: 30_000 }).toBe(0)
    await page.waitForTimeout(2000)
    const idle = (await takeFrames(page)).frames.length
    await play(page, id, { A: pages[0], B: pages[1] }, name === 'ekran kartı' ? 8 : 10)
    await page.waitForTimeout(1000)
    const { frames, size } = await takeFrames(page)
    // İlk üçte bir ayrı yazılır, uyarlanan kalite sonradan devreye girer.
    const gaps = intervals(frames)
    const late = gaps.slice(Math.floor(gaps.length / 2))
    results[`${rate}x`] = {
      kare: frames.length, bosta: idle, cozunurluk: size.join('×'), araMs: spread(gaps), sonYariMs: spread(late), fps50: Math.round(1000 / percentile(late, 0.5)), fps95: Math.round(1000 / percentile(late, 0.95)),
      betikMs: spread(frames.map(({ cost }) => cost)),
      basamaklar: byWidth([...warmup, ...frames]),
    }
    await page.context().close()
    const over = await command(pages[0], id, { type: 'resign', expectedRevision: (await readMatch(pages[0], id)).match.revision })
    expect(over.status).toBe(200)
  }
  report(`kare-${name.replaceAll(' ', '-').replaceAll('ı', 'i')}`, results)
  await browser.close()
})

/** Komut sayfanın dışından gider, böylece 3D çizimle aynı iş parçacığını beklemez. Süreler sunucuya gidip gelmedir. */
async function decide(page: Page, baseURL: string, id: string) {
  const { match } = await (await page.request.get(`/api/matches/${id}`)).json() as { match: MatchView }
  const { state, revision } = match
  if (state.phase !== 'roll' && state.phase !== 'move') throw new Error('Maç bitti')
  const body = state.phase === 'roll' ? { type: 'roll' } : { type: 'submitTurn', steps: legalTurns(state.board, state.player, state.dice)[0] }
  const sent = Date.now()
  const response = await page.request.post(`/api/matches/${id}/commands`, { headers: { origin: baseURL }, data: { commandId: randomUUID(), expectedRevision: revision, ...body } })
  expect(response.status()).toBe(200)
  return { sent, took: Date.now() - sent, match: (await response.json() as { match: MatchView }).match }
}

/** A'nın kararı ile aynı kararın B'nin ekranında görünmesi arasındaki süre. İki sayfa aynı saati kullanır. */
async function latency(browser: Browser, baseURL: string, live: boolean) {
  const { pages, people } = await pair(browser, baseURL, live)
  const [ali, vera] = pages
  const queries: number[] = []
  vera.on('requestfinished', request => { if (request.url().includes('?after=')) queries.push(request.timing().responseEnd) })
  // Yanıtın ekrana ulaştığı an. Görünme anı buna ek olarak zarın ve pulun hareketini de içerir.
  const arrivals = new Map<number, number>()
  vera.on('response', async response => {
    if (!response.url().includes('?after=')) return
    const at = Date.now()
    const revision = Number(/"revision":(\d+)/.exec(await response.text().catch(() => ''))?.[1])
    if (revision && !arrivals.has(revision)) arrivals.set(revision, at)
  })
  const [reached, seen, commands]: [number[], number[], number[]] = [[], [], []]
  let missed = 0
  let id = await seatAt(pages, people as [Account, Account], opening)
  const observe = () => vera.evaluate(() => {
    const seen: Record<string, number> = Object.assign(window, { gorulme: {} }).gorulme
    const note = () => { const revision = document.querySelector('main')?.dataset.surum; if (revision) seen[revision] ??= Date.now() }
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-surum'] })
  })
  await observe()
  for (const end = Date.now() + LATENCY_MS; Date.now() < end;) {
    const { match } = await readMatch(ali, id)
    if (match.state.phase === 'over') {
      id = await seatAt(pages, people as [Account, Account], opening)
      await observe()
      arrivals.clear()
      continue
    }
    if (match.state.phase === 'opening') throw new Error('Açılış yapılmamış')
    if (match.state.player === 'B') {
      const { state } = (await decide(vera, baseURL, id)).match
      if (state.phase === 'move') await decide(vera, baseURL, id)
      await setHidden(vera, true)
      await setHidden(vera, false)
      // Yetişemeyen ekran ölçüme girmez ama sayılır.
      await expectSynced(id, [vera], 5000).catch(() => { missed++ })
      continue
    }
    // İnsanın kararı sorgu aralığına denk düşmez.
    await ali.waitForTimeout(Math.random() * 500)
    const { sent, took, match: { revision } } = await decide(ali, baseURL, id)
    const shown = await vera.waitForFunction(wanted => {
      const found = Object.entries((window as unknown as { gorulme: Record<string, number> }).gorulme).filter(([key]) => Number(key) >= wanted).map(([, at]) => at)
      return found.length > 0 && Math.min(...found)
    }, revision, { timeout: 5000, polling: 50 }).catch(() => null)
    commands.push(took)
    const arrived = [...arrivals].filter(([found]) => found >= revision).map(([, at]) => at)
    if (arrived.length > 0) reached.push(Math.min(...arrived) - sent)
    if (shown) seen.push((await shown.jsonValue() as number) - sent)
    else missed++
  }
  return { ulasmaMs: spread(reached), gorunmeMs: spread(seen), yetismeyen: missed, komutMs: spread(commands), surumSorgusuMs: spread(queries.filter(ms => ms > 0)) }
}

test('güncelleme gecikmesi · iki mod', async ({ browser, baseURL }) => {
  const [polling, live] = await Promise.all([latency(browser, baseURL!, false), latency(browser, provider(baseURL!), true)])
  report('gecikme', { ...environment, temelMod: polling, saglayiciMod: live, not: 'yerel sunucu ve PostgreSQL, sağlayıcı taklit. Aynı bölge ölçümü değildir' })
})
