import { appendFileSync, mkdirSync } from 'node:fs'
import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { livePolicy } from '@/live/policy'
import { setHidden } from '../e2e/yardimci'
import { openProxy } from '../vekil'
import { advance, expectSynced, playTurn, readMatch, resign, seatedAt, seatTwo, table } from './masa'
import { breakPublishing, fakeAbly, published } from './sahte-ably'
import { join, newEmail, newName } from './yardimci'

test.describe.configure({ timeout: 120_000 })
test.use({ locale: 'tr-TR' })

const newPage = async (browser: Browser, page: Page, options: BrowserContextOptions = {}) => (await browser.newContext({ ...options, locale: 'tr-TR', baseURL: new URL(page.url() === 'about:blank' ? 'http://localhost' : page.url()).origin })).newPage()

/** Ekranın kendi durum sorguları. Testin `readMatch` okuması `after` taşımadığı için sayılmaz. */
function countPolls(page: Page) {
  const polls: { bytes: number }[] = []
  page.on('response', async response => {
    if (!/\/api\/matches\/[^/]+\?after=/.test(response.url())) return
    const poll = { bytes: 0 }
    polls.push(poll)
    poll.bytes = (await response.body().catch(() => Buffer.alloc(0))).length
  })
  return polls
}

/** Durum satırında görünen her metni biriktirir. */
async function watchStatus(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = Object.assign(window, { gorulen: [] as string[] }).gorulen
    new MutationObserver(() => seen.push(document.querySelector('main p[role=status]')?.textContent ?? '')).observe(document.querySelector('main')!, { subtree: true, childList: true, characterData: true })
  })
  return () => page.evaluate(() => (window as unknown as { gorulen: string[] }).gorulen.splice(0).join('|'))
}

/** Ölçümler sınama raporuna ve `.artifacts/olcum` altına yazılır. */
function note(name: string, value: string) {
  test.info().annotations.push({ type: name, description: value })
  mkdirSync('.artifacts/olcum', { recursive: true })
  appendFileSync('.artifacts/olcum/esitleme.txt', `${test.info().project.name} · ${name} · ${value}\n`)
}
const timed = async (work: () => Promise<unknown>) => {
  const start = Date.now()
  await work()
  return Date.now() - start
}

/** Sıra A'da ve zar bekleniyorken durur, böylece B rakibini bekler. */
async function untilRollOf(id: string, seat: 'A' | 'B', players: { A: Page; B: Page }) {
  for (let i = 0; i < 8; i++) {
    const { state } = (await readMatch(players.A, id)).match
    if (state.phase === 'roll' && state.player === seat) return
    await advance(id, players, 1)
  }
  throw new Error('Sıra gelmedi')
}

test.describe('temel mod · anahtar yok, yalnız sürüm sorgusu', () => {
  test('gizlenen, ağı kesilen ve yenilenen ekran rakiple aynı son sürüme döner', async ({ page: ali, browser }) => {
    await ali.goto('/')
    const vera = await newPage(browser, ali)
    const id = await seatTwo(ali, vera)
    expect(await ali.evaluate(async id => (await fetch('/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'match', id }) })).json(), id)).toEqual({ grant: null })
    // Vera'nın ikinci cihazı. İlk ekran gizli veya ağsızken onun adına oynar.
    const other = await (await browser.newContext({ locale: 'tr-TR', baseURL: new URL(ali.url()).origin, storageState: await vera.context().storageState() })).newPage()
    await other.goto('/')
    const players = { A: ali, B: other }
    const polls = countPolls(vera)

    await advance(id, players, 2)
    await expectSynced(id, [ali, vera])

    // Arka plan: sorgu durur, dönünce kaçan atışlar oynatılmaz.
    const seen = await watchStatus(vera)
    await setHidden(vera, true)
    await vera.waitForTimeout(500)
    const before = polls.length
    await advance(id, players, 7)
    await vera.waitForTimeout(3_000)
    expect(polls.length).toBe(before)
    await seen()
    await setHidden(vera, false)
    note('arka plandan dönüş', `${await timed(() => expectSynced(id, [vera]))} ms`)
    expect(await seen()).not.toContain('Zarlar atılıyor')
    await expectSynced(id, [ali, vera])

    // Kesinti: karar düğmeleri kapanır, rakip ilerler, ağ gelince ekran yetişir.
    await untilRollOf(id, 'B', players)
    await expectSynced(id, [ali, vera])
    await vera.context().setOffline(true)
    note('kopmanın görülmesi', `${await timed(() => expect(vera.getByText('Bağlantı koptu, yeniden bağlanılıyor…')).toBeVisible({ timeout: 20_000 }))} ms`)
    await expect(vera.getByRole('button', { name: table.tr.roll })).toBeDisabled()
    await advance(id, players, 3)
    await vera.context().setOffline(false)
    note('ağ gelince yetişme', `${await timed(() => expectSynced(id, [vera], 40_000))} ms`)
    await expect(vera.getByText('Bağlantı koptu, yeniden bağlanılıyor…')).toHaveCount(0)

    // Yenilenen sekme.
    await advance(id, players, 1)
    await vera.reload()
    await expectSynced(id, [ali, vera])

    await resign(ali, id)
    const last = await expectSynced(id, [ali, vera])
    expect(last.ending).toMatchObject({ winner: 'B', reason: 'resign' })
    await expect(vera.getByRole('heading', { name: table.tr.won })).toBeVisible()
    await expect(ali.getByRole('heading', { name: table.tr.lost })).toBeVisible()
    await Promise.all([vera.context().close(), other.context().close()])
  })

  test('yanıtı kaybolan zar sayfa yenilenince ikinci kez atılmaz', async ({ page: ali, browser, baseURL }) => {
    await ali.goto('/')
    const vera = await newPage(browser, ali)
    const id = await seatTwo(ali, vera)
    await untilRollOf(id, 'A', { A: ali, B: vera })
    const { revision } = await expectSynced(id, [ali, vera])
    // Komut sunucuya ulaşır, yanıtı oyuncuya gelmez.
    const vekil = await openProxy(baseURL!)
    await ali.goto(`${vekil.address}/mac/${id}`)
    await expectSynced(id, [ali, vera])
    vekil.mute(/\/commands$/)
    await ali.getByRole('button', { name: table.tr.roll, disabled: false }).click()
    await expect.poll(vekil.lost).toBeGreaterThan(0)
    vekil.mute(null)
    await ali.reload()
    const { state, revision: now } = await expectSynced(id, [ali, vera])
    expect(now).toBe(revision + 1)
    if (state.phase === 'move') await playTurn(ali, table.tr)
    await expect.poll(async () => (await readMatch(ali, id)).match.revision).toBe(revision + (state.phase === 'move' ? 2 : 1))
    await expectSynced(id, [ali, vera])
    await vera.context().close()
    await vekil.close()
  })

  test('bekleyen ekran iki saniyede bir küçük yanıt alır', async ({ page: ali, browser }) => {
    await ali.goto('/')
    const vera = await newPage(browser, ali)
    const id = await seatTwo(ali, vera)
    await untilRollOf(id, 'A', { A: ali, B: vera })
    await expectSynced(id, [ali, vera])
    const [own, waiting] = [countPolls(ali), countPolls(vera)]
    await vera.waitForTimeout(20_000)
    // Beklenti 10 ve 4. Pay, sapma ve sınırdaki istek içindir.
    expect(waiting.length).toBeGreaterThanOrEqual(7)
    expect(waiting.length).toBeLessThanOrEqual(13)
    expect(own.length).toBeGreaterThanOrEqual(2)
    expect(own.length).toBeLessThanOrEqual(6)
    for (const { bytes } of [...own, ...waiting]) expect(bytes).toBeLessThan(60)
    note('20 sn sorgu', `bekleyen ${waiting.length}, sırası gelen ${own.length}, yanıt ${waiting[0]!.bytes} bayt`)
    await vera.context().close()
  })
})

test.describe('sağlayıcılı mod · sahte Ably, gerçek istemci paketi', () => {
  // WebKit'te görevdeki servis çalışanı isteği sahte Ably'den önce ağa çıkarır, gerçek servise istek gitmesin.
  const plain = { serviceWorkers: 'block' } as const
  test.use({ ...plain, baseURL: `http://localhost:${Number(process.env.E2E_PORT ?? 3101) + 1}` })

  test('bildirim gelince çeker, yinelenen ve geciken bildirim sorgu açmaz, kaybolanı seyrek denetim bulur', async ({ page: ali, browser }) => {
    await ali.goto('/')
    const vera = await newPage(browser, ali, plain)
    const [, hub] = [await fakeAbly(ali), await fakeAbly(vera)]
    const id = await seatTwo(ali, vera)
    const channel = `mac:${id}`
    const players = { A: ali, B: vera }
    await expect.poll(hub.channels, { timeout: 15_000 }).toEqual([channel])
    await untilRollOf(id, 'A', players)
    await expectSynced(id, [ali, vera])
    const polls = countPolls(vera)
    await vera.waitForTimeout(8_000)
    expect(polls.length).toBeLessThanOrEqual(1)

    // Hamle kanaldan duyulur.
    let before = polls.length
    await advance(id, players, 1)
    note('bildirimle yetişme, atış dahil', `${await timed(() => expectSynced(id, [vera], livePolicy.fastMs * 3))} ms`)
    expect(polls.length - before).toBeLessThanOrEqual(2)

    // Mesajlar yalnız tür, kimlik ve sürüm taşır.
    const messages = published(channel).map(({ data }) => JSON.parse(data) as object)
    expect(messages.length).toBeGreaterThan(0)
    for (const message of messages) expect(message).toEqual({ type: 'match', id, revision: expect.any(Number) })

    // Aynı ve eski bildirimlerin tekrarı.
    before = polls.length
    hub.replay(channel)
    hub.replay(channel)
    await vera.waitForTimeout(1_500)
    expect(polls.length - before).toBeLessThanOrEqual(1)
    await expectSynced(id, [ali, vera])

    // Geciken bildirimler topluca gelir, ekran son sürüme varır.
    hub.hold(true)
    await advance(id, players, 3)
    hub.hold(false)
    await expectSynced(id, [ali, vera])

    // Yayın başarısız: hamle yine geçer, ekranı seyrek denetim yetiştirir.
    breakPublishing(channel, true)
    const count = published(channel).length
    await advance(id, players, 1)
    expect(published(channel)).toHaveLength(count)
    note('kayıp bildirimi telafi', `${await timed(() => expectSynced(id, [vera], livePolicy.checkMs * 1.25 + 10_000))} ms`)

    // Yine kayıp: bu kez oyuncu ekrana dokunup odağı geri getirir.
    await vera.waitForTimeout(1_200)
    await advance(id, players, 1)
    await vera.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expectSynced(id, [vera], 6_000)
    breakPublishing(channel, false)

    await resign(vera, id)
    expect((await expectSynced(id, [ali, vera])).ending).toMatchObject({ winner: 'A' })
    expect(hub.refused).toEqual([])
    await vera.context().close()
  })

  test('kanal kopunca temel moda döner, gelince seyrekleşir', async ({ page: ali, browser }) => {
    await ali.goto('/')
    const vera = await newPage(browser, ali, plain)
    const hub = await fakeAbly(vera)
    const id = await seatTwo(ali, vera)
    const players = { A: ali, B: vera }
    await expect.poll(hub.channels, { timeout: 15_000 }).toEqual([`mac:${id}`])
    await untilRollOf(id, 'A', players)
    await expectSynced(id, [ali, vera])
    const polls = countPolls(vera)
    hub.cut()
    await expect.poll(() => polls.length, { timeout: 12_000 }).toBeGreaterThanOrEqual(3)
    await advance(id, players, 2)
    await expectSynced(id, [ali, vera])
    // Kanalın kopması oyunun kopması değildir.
    await expect(vera.getByText('Bağlantı koptu, yeniden bağlanılıyor…')).toHaveCount(0)

    hub.restore()
    await expect.poll(hub.channels, { timeout: 40_000 }).toEqual([`mac:${id}`])
    await vera.waitForTimeout(1_000)
    const before = polls.length
    await vera.waitForTimeout(8_000)
    expect(polls.length - before).toBeLessThanOrEqual(1)
    await advance(id, players, 2)
    await expectSynced(id, [ali, vera])
    await vera.context().close()
  })

  test('davet sahibi masaya bildirimle geçer, üçüncü kişi maçı dinleyemez', async ({ page: owner, browser }) => {
    await owner.goto('/')
    const [friend, third] = [await newPage(browser, owner, plain), await newPage(browser, owner, plain)]
    const hub = await fakeAbly(owner)
    await Promise.all([join(owner, newEmail(), newName('Ece ')), join(friend, newEmail(), newName('Naz ')), join(third, newEmail(), newName('Kaan '))])
    const { code } = await owner.evaluate(async () => (await fetch('/api/lobby/room', { method: 'POST' })).json()) as { code: string }
    await owner.reload()
    await expect.poll(hub.channels, { timeout: 15_000 }).toEqual([expect.stringMatching(/^oyuncu:/)])
    const [channel] = hub.channels() as [string]
    const place = await friend.evaluate(async code => (await fetch('/api/lobby/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) })).json(), code) as { place: { kind: string; id: string } }
    expect(place.place.kind).toBe('match')
    expect(await seatedAt(owner)).toBe(place.place.id)
    expect(published(channel).map(({ data }) => JSON.parse(data) as object)).toEqual([{ type: 'place' }])

    const ask = (page: Page) => page.evaluate(async id => {
      const response = await fetch('/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'match', id }) })
      return { status: response.status, body: await response.json() as { grant?: { channel: string } } }
    }, place.place.id)
    expect((await ask(friend)).body.grant!.channel).toBe(`mac:${place.place.id}`)
    expect(await ask(third)).toMatchObject({ status: 404, body: { hata: 'macYok' } })
    await Promise.all([friend.context().close(), third.context().close()])
  })
})
