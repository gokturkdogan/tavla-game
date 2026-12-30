import { expect, test, type Browser, type Page } from '@playwright/test'
import { eq, sql } from 'drizzle-orm'
import { applyAction, legalTurns, type Action, type Color, type GameState, type Step } from '@/game'
import type { MatchEvent, MatchView } from '@/play/match-view'
import { winRates } from '@/play/rewards'
import { getDatabase, transact } from '@/server/db/client'
import { matches, wallets } from '@/server/db/schema'
import { createMatch, databaseNow, lockMatch, recordEvents } from '@/server/match/store'
import { chooseLanguage } from '../e2e/yardimci'
import { seeded } from '../game/yardimci'
import { expectSynced, newPair, playTurn, readMatch, record, seatAt, seatedAt, table } from './masa'
import { signIn } from './yardimci'

// Kabul senaryoları. Ali Türkçe ve A koltuğunda, Vera Rusça ve B koltuğundadır. Her test kendi iki hesabını açar.
test.describe.configure({ timeout: 120_000 })
test.use({ locale: 'tr-TR' })

const openVera = async (browser: Browser) => (await browser.newContext({ locale: 'ru-RU', reducedMotion: 'reduce' })).newPage()
const status = (page: Page) => page.locator('main p[role=status]')
const mark = (page: Page, name: string | RegExp) => page.getByRole('img', { name, exact: true })
const step = (from: Step['from'], to: Step['to'], die: Step['die']): Step => ({ from, to, die })

/** Ali 5 ve 11'de tek pul bırakır, Vera 4-3 atar. 4 ile 1'den 5'e gelen pul kırar. */
const beforeHit: MatchEvent[] = [
  { type: 'opening', dice: { A: 2, B: 1 } },
  { type: 'turn', player: 'A', steps: [step(13, 11, 2), step(6, 5, 1)] },
  { type: 'roll', player: 'B', dice: [4, 3] },
]
/** Ali'nin kırık pulu var ve zarı o atacak. */
const afterHit: MatchEvent[] = [...beforeHit, { type: 'turn', player: 'B', steps: [step(1, 5, 4), step(12, 15, 3)] }]

const endings = {
  tr: { normal: 'Normal bitiş', mars: 'Mars', katmerli: 'Katmerli mars' },
  ru: { normal: 'Обычный финал', mars: 'Марс', katmerli: 'Кокс' },
}

/** Oyunun ortasını sunucunun yazma yolundan, belirli zarlarla geçer. İki taraftan biri 11 pulunu toplayınca durur. */
function middleGame(start: GameState): MatchEvent[] {
  const random = seeded(13)
  const events: Action[] = []
  let state = start
  while (state.phase !== 'roll' || Math.max(state.board.off.A, state.board.off.B) < 11) {
    if (state.phase !== 'roll' && state.phase !== 'move') throw new Error('Maç erken bitti')
    const event: Action = state.phase === 'roll' ? { type: 'roll', player: state.player, dice: random.dice() }
      : { type: 'turn', player: state.player, steps: random.pick(legalTurns(state.board, state.player, state.dice)) }
    const result = applyAction(state, event)
    if (!result.ok) throw new Error('Olay uymuyor')
    events.push(event)
    state = result.state
  }
  return events
}

test('biri Türkçe, diğeri Rusça iki oyuncu maçı açılıştan sonuca kadar oynar', async ({ page: ali, browser }) => {
  // TAM_MAC=1: maçın ortası da ekrandan oynanır, birkaç dakika sürer.
  const whole = process.env.TAM_MAC === '1'
  test.setTimeout(whole ? 900_000 : 180_000)
  const vera = await openVera(browser)
  const people = await newPair(ali, vera)
  const pages = { A: ali, B: vera } as const
  const id = await seatAt([ali, vera], people, [{ type: 'opening', dice: { A: 6, B: 4 } }])
  // Sayfanın içinden sorulmaz. Yazılım çizicide yük altındaki sayfa saniyelerce yanıt veremez, sunucu ise hazırdır.
  const revisionOf = async () => (await (await ali.request.get(`/api/matches/${id}`)).json() as { match: MatchView }).match.revision
  await expect(status(ali)).toContainText('Büyük zar senin, sen başla')
  await expect(status(vera)).toContainText('У соперника больше, он начинает')
  await expect(vera.getByRole('button', { name: table.ru.roll })).toBeDisabled()

  /** Sıradaki oyuncu ekranından oynar, karşı taraf aynı anda kendi dilinde bekler. */
  async function turn(): Promise<boolean> {
    const { match } = await readMatch(ali, id)
    if (match.state.phase !== 'roll' && match.state.phase !== 'move') return false
    const { player } = match.state
    const [own, rival] = player === 'A' ? [ali, vera] : [vera, ali]
    const [ownText, rivalText] = player === 'A' ? [table.tr, table.ru] : [table.ru, table.tr]
    // Süre iki ekranda da tek yerde, sıranın kimde olduğunu yazan satırdadır.
    for (const page of [own, rival]) await expect(page.locator('main section').getByRole('timer')).toBeVisible({ timeout: 15_000 })
    let revision = match.revision
    if (match.state.phase === 'roll') {
      await own.getByRole('button', { name: ownText.roll, disabled: false }).click({ timeout: 20_000 })
      await expect.poll(revisionOf).toBeGreaterThan(revision)
      const rolled = (await readMatch(ali, id)).match
      revision = rolled.revision
      // Oynanamayan zar kendiliğinden geçer.
      if (rolled.state.phase !== 'move' || rolled.state.player !== player) return true
      const [first, second] = rolled.state.dice
      await expect(status(rival)).toContainText(rivalText === table.tr ? `Rakibin ${first}-${second} oynuyor` : `Соперник играет ${first}-${second}`, { timeout: 15_000 })
    }
    await expect(rival.getByRole('button', { name: rivalText.confirm })).toHaveCount(0)
    await playTurn(own, ownText)
    await expect.poll(revisionOf).toBeGreaterThan(revision)
    return true
  }

  for (let count = 0; count < 3; count++) {
    expect(await turn()).toBe(true)
    await expectSynced(id, [ali, vera])
    for (const [seat, page] of Object.entries(pages) as [Color, Page][]) {
      const [own, rival] = seat === 'A' ? people : [people[1], people[0]]
      await expect(page.locator('main section').getByText(own.name)).toBeVisible()
      await expect(page.locator('main header').getByText(rival.name)).toBeVisible()
    }
  }
  if (!whole) {
    await record(id, middleGame)
    await expectSynced(id, [ali, vera], 30_000)
  }
  for (let count = 0; count < 300 && await turn(); count++) if (!whole) await expectSynced(id, [ali, vera], 20_000)

  const { ending } = await expectSynced(id, [ali, vera], 20_000)
  expect(ending?.reason).toBe('board')
  const { winner, kind } = ending!
  await expect(ali.getByRole('heading', { name: winner === 'A' ? table.tr.won : table.tr.lost })).toBeVisible()
  await expect(vera.getByRole('heading', { name: winner === 'B' ? table.ru.won : table.ru.lost })).toBeVisible()
  // Son zarın sonucu önce yazılır. Altın yalnız kazananın satırındadır.
  const { scores } = (await readMatch(ali, id)).match
  const gold = winRates[kind].gold
  expect(scores).toEqual({ A: { points: expect.any(Number), gold: winner === 'A' ? gold : 0 }, B: { points: expect.any(Number), gold: winner === 'B' ? gold : 0 } })
  await expect(status(ali)).toHaveText(new RegExp(`(^|\\. )${endings.tr[kind]} · ${scores.A.points} puan${winner === 'A' ? ` · ${gold} altın` : ''}$`))
  await expect(status(vera)).toHaveText(new RegExp(`(^|\\. )${endings.ru[kind]} · ${scores.B.points} очк(о|а|ов)${winner === 'B' ? ` · ${gold} монет[аы]?` : ''}$`))
  // Taç iki ekranda da aynı oyuncunun adındadır.
  await expect(ali.locator(winner === 'A' ? 'main section' : 'main header').getByRole('img', { name: 'Kazanan' })).toBeVisible()
  await expect(vera.locator(winner === 'B' ? 'main section' : 'main header').getByRole('img', { name: 'Победитель' })).toBeVisible()

  await ali.getByRole('button', { name: table.tr.lobby }).click()
  await ali.getByRole('button', { name: new RegExp(`^${people[0].name}`) }).click()
  await expect(ali.getByText(`${scores.A.points.toLocaleString('tr')}`, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
  await ali.getByRole('tab', { name: 'Maçlar' }).click()
  await expect(ali.getByText(`1 maç · ${winner === 'A' ? 1 : 0} galibiyet`)).toBeVisible({ timeout: 15_000 })
  await expect(ali.getByRole('listitem').filter({ hasText: people[1].name })).toHaveCount(1)
  await vera.context().close()
})

test('kırma iki ekranda aynı görünür, onaylanmayan taslak rakibe gitmez', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const id = await seatAt([ali, vera], await newPair(ali, vera), beforeHit)
  await expect(status(ali)).toContainText('Rakibin 4-3 oynuyor')
  // Vera'nın 24. hanesi Ali'nin 1. hanesidir.
  await vera.getByRole('button', { name: 'Пойти с пункта 24' }).press('Enter')
  await vera.getByRole('group', { name: 'Куда можно пойти' }).getByRole('button', { name: /Пункт 20.*Бьёт/ }).click()
  await expect(mark(vera, '1 шашка на баре')).toBeVisible()
  await ali.waitForTimeout(2_500)
  await expect(mark(ali, '1 kırık')).toHaveCount(0)

  await playTurn(vera, table.ru)
  await expect(mark(ali, '1 kırık')).toBeVisible({ timeout: 15_000 })
  await expect(ali.locator('main section').getByRole('img', { name: '1 kırık' })).toBeVisible()
  await expect(vera.locator('main header').getByRole('img', { name: '1 шашка на баре' })).toBeVisible()
  await expect(status(ali)).toContainText('Sıra sende')
  await expect(status(vera)).toContainText('Ход соперника')
  const { state } = await expectSynced(id, [ali, vera])
  expect(state.board.bar).toEqual({ A: 1, B: 0 })
  await vera.context().close()
})

test('giriş kapalıysa sıra kendiliğinden geçer ve iki taraf nedenini okur', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const id = await seatAt([ali, vera], await newPair(ali, vera), afterHit)
  await expect(ali.getByRole('button', { name: table.tr.roll })).toBeEnabled()
  // Ali 6-6 atar, Vera'nın 6. hanesi beş pulla kapalıdır.
  await record(id, () => [{ type: 'roll', player: 'A', dice: [6, 6] }])
  await expect(status(ali)).toContainText('Giriş kapalı, giremedin. Sıra rakibinde', { timeout: 15_000 })
  await expect(status(vera)).toContainText('Соперник не вошёл, ходите вы', { timeout: 15_000 })
  await expect(ali.getByRole('button', { name: table.tr.roll })).toBeDisabled()
  const { state } = await expectSynced(id, [ali, vera])
  expect(state).toMatchObject({ phase: 'roll', player: 'B', board: { bar: { A: 1 } } })
  await vera.getByRole('button', { name: table.ru.roll, disabled: false }).click()
  await expect.poll(async () => (await readMatch(ali, id)).match.last).toMatchObject({ type: 'roll', player: 'B' })
  await vera.context().close()
})

test('teslim onayla biter, rövanş ancak iki taraf isteyince açılır', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const id = await seatAt([ali, vera], await newPair(ali, vera), afterHit)
  const rematches = () => getDatabase().$count(matches, eq(matches.rematchOf, id))
  // Sıra Ali'deyken de teslim olunabilir.
  await vera.getByRole('button', { name: 'Меню партии' }).click()
  await vera.getByRole('dialog', { name: 'Меню партии' }).getByRole('button', { name: 'Сдаться' }).click()
  const question = vera.getByRole('dialog', { name: 'Сдаться?' })
  await expect(question.getByText('Победит соперник. Вы не сняли ни одной шашки, это марс.')).toBeVisible()
  expect((await readMatch(ali, id)).match.ending).toBeNull()
  await question.getByRole('button', { name: 'Сдаться' }).click()

  await expect(vera.getByRole('heading', { name: table.ru.lost })).toBeVisible({ timeout: 15_000 })
  await expect(status(vera)).toContainText('Вы сдались. Марс · Партия короткая, без наград')
  await expect(ali.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 15_000 })
  await expect(status(ali)).toContainText('Rakibin teslim oldu. Mars · Kısa maç, ödül yok')

  await ali.getByRole('button', { name: 'Rövanş', exact: true }).click()
  await expect(ali.getByRole('button', { name: 'Yanıt bekleniyor…' })).toBeDisabled()
  const accept = vera.getByRole('button', { name: 'Принять реванш' })
  await expect(accept).toBeVisible({ timeout: 15_000 })
  await ali.waitForTimeout(3_000)
  expect(await rematches()).toBe(0)
  await accept.click()
  const [next, same] = await Promise.all([seatedAt(ali, id), seatedAt(vera, id)])
  expect(same).toBe(next)
  expect(await rematches()).toBe(1)
  // Renkler değişir, eski maçın sonucu olduğu gibi kalır.
  expect((await readMatch(ali, next)).match.seat).toBe('B')
  expect((await readMatch(ali, id)).match.ending).toEqual({ winner: 'A', kind: 'mars', points: 2, reason: 'resign' })
  await vera.context().close()
})

test('süre iki ekranda işler, dolunca sunucu maçı bitirir', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const id = await seatAt([ali, vera], await newPair(ali, vera), afterHit)
  await getDatabase().update(matches).set({ deadlineAt: sql`clock_timestamp() + interval '9 seconds'` }).where(eq(matches.id, id))
  const seconds = async (page: Page) => Number((await page.getByRole('timer').innerText()).split(':')[1])
  // Bekleyen ekran iki saniyede bir sorar, sırası gelen ekran öne gelince.
  await ali.evaluate(() => window.dispatchEvent(new Event('focus')))
  for (const page of [ali, vera]) await expect(page.getByRole('timer')).toHaveAttribute('data-az', 'true', { timeout: 8_000 })
  const [own, seen] = await Promise.all([seconds(ali), seconds(vera)])
  expect(Math.abs(own - seen)).toBeLessThanOrEqual(1)
  await expect(ali.getByRole('heading', { name: table.tr.lost })).toBeVisible({ timeout: 25_000 })
  await expect(status(ali)).toContainText('Süren doldu. Mars · Kısa maç, ödül yok')
  await expect(vera.getByRole('heading', { name: table.ru.won })).toBeVisible({ timeout: 25_000 })
  await expect(status(vera)).toContainText('У соперника вышло время. Марс · Партия короткая, без наград')
  expect((await readMatch(vera, id)).match).toMatchObject({ ending: { winner: 'B', reason: 'timeout' }, remainingMs: null })
  await expect(ali.getByRole('timer')).toHaveCount(0)
  await vera.context().close()
})

test('geçmişte yalnız kendi biten maçları sayfa sayfa durur, dil değişince çoğalmaz', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const [a, b] = await newPair(ali, vera)
  // On iki biten maçın beşini Vera, yedisini Ali kazanır. On üçüncü sürer.
  for (let index = 0; index < 13; index++) {
    await transact(getDatabase(), async tx => {
      const id = await createMatch(tx, index % 2 ? { A: b.id, B: a.id } : { A: a.id, B: b.id })
      const aliSeat: Color = index % 2 ? 'B' : 'A'
      const end: MatchEvent[] = index === 12 ? [] : [{ type: 'resign', player: index < 5 ? aliSeat : aliSeat === 'A' ? 'B' : 'A', kind: 'normal' }]
      await recordEvents(tx, (await lockMatch(tx, id))!, [{ type: 'opening', dice: { A: 6, B: 4 } }, ...end], await databaseNow(tx))
    })
  }
  const rows = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name })
  await Promise.all([ali.goto('/profil'), vera.goto('/profil')])
  await Promise.all([ali.getByRole('tab', { name: 'Maçlar' }).click(), vera.getByRole('tab', { name: 'Партии' }).click()])
  await expect(ali.getByText('12 maç · 7 galibiyet')).toBeVisible()
  await expect(vera.getByText('12 партий · 5 побед')).toBeVisible()
  await expect(rows(ali, b.name)).toHaveCount(10)
  await expect(rows(ali, b.name).first()).toContainText('KazandınNormal · teslim')
  await expect(rows(vera, a.name).first()).toContainText('ПоражениеОбычный финал · сдача')
  await ali.getByRole('button', { name: 'Daha fazla göster' }).click()
  await expect(rows(ali, b.name)).toHaveCount(12)
  await expect(rows(ali, b.name).last()).toContainText('Kaybettin')
  await chooseLanguage(ali, 'Русский')
  await expect(ali.getByText('12 партий · 7 побед')).toBeVisible()
  await expect(rows(ali, b.name)).toHaveCount(12)
  await vera.context().close()
})

test('oturumu kapanan oyuncu girişten sonra aynı maça döner, lobiye çıkmak maçı bitirmez', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const [a, b] = await newPair(ali, vera)
  const id = await seatAt([ali, vera], [a, b], beforeHit)
  const lost = ali.getByText('Oturumun kapandı. Giriş yapınca kaldığın yerden devam edersin.')
  await expect(lost).toHaveCount(0)
  await ali.context().clearCookies()
  await expect(lost).toBeVisible({ timeout: 15_000 })
  expect(new URL(ali.url()).pathname).toBe(`/mac/${id}`)
  await signIn(ali, a.email)
  expect(await seatedAt(ali)).toBe(id)
  await expectSynced(id, [ali, vera], 30_000)

  // Başka cihazda ana sayfadan giren oyuncu da doğrudan masasına oturur.
  const phone = await (await browser.newContext({ locale: 'tr-TR' })).newPage()
  await phone.context().setExtraHTTPHeaders({ 'x-real-ip': '10.200.0.1' })
  await phone.goto('/')
  await expect(phone.getByText('Oturumun kapandı.')).toHaveCount(0)
  await signIn(phone, a.email)
  expect(await seatedAt(phone)).toBe(id)

  await phone.getByRole('button', { name: 'Maç menüsü' }).click()
  await phone.getByRole('button', { name: table.tr.lobby }).click()
  await expect(phone.getByRole('heading', { name: 'Maçın sürüyor' })).toBeVisible()
  await phone.waitForTimeout(1_500)
  expect(new URL(phone.url()).pathname).toBe('/')
  expect((await readMatch(vera, id)).match).toMatchObject({ ending: null, revision: beforeHit.length })
  await phone.getByRole('button', { name: 'Maça dön' }).click()
  expect(await seatedAt(phone)).toBe(id)
  await Promise.all([phone.context().close(), vera.context().close()])
})

test('canlı sitede deneme sayfası ve deneme düğmesi yoktur', async ({ request }) => {
  for (const page of ['mac', 'oyun', 'masa', 'lobi', 'profil', 'posta', 'giris', 'ses', 'marka', 'gecis']) {
    expect((await request.get(`/onizleme/${page}`)).status(), page).toBe(404)
  }
})

test('ikram altınla söylenir ve rakibe gönderilir, iki masada da maç boyunca durur', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const people = await newPair(ali, vera)
  await getDatabase().insert(wallets).values({ userId: people[0].id, gold: 55 })
  const id = await seatAt([ali, vera], people, [{ type: 'opening', dice: { A: 6, B: 4 } }])
  const order = async (item: string, price: number, gift = false) => {
    await ali.getByRole('button', { name: 'Masaya ikram söyle' }).click()
    const menu = ali.getByRole('dialog', { name: 'Masaya ikram söyle' })
    await menu.getByRole('button', { name: `${item}, ${price} altın` }).click()
    if (gift) await menu.getByRole('checkbox', { name: /^Karşındakine gönder/ }).check()
    await menu.getByRole('button', { name: `${item} ${gift ? 'gönder' : 'söyle'}, ${price} altın` }).click()
    await expect(menu).toHaveCount(0)
  }
  await order('Baklava', 30)
  await expect(ali.getByText('Baklava masada')).toBeVisible()
  await expect(vera.getByText('Соперник заказал: Пахлава')).toBeVisible({ timeout: 15_000 })
  await order('Çay', 10)
  await order('Simit', 10, true)
  await expect(ali.getByText('Rakibine gönderdin: Simit')).toBeVisible()
  await expect(vera.getByText('Соперник угощает вас: Симит')).toBeVisible({ timeout: 15_000 })
  const treats = [{ seat: 'A', slot: 0, item: 'baklava', gift: false }, { seat: 'A', slot: 1, item: 'cay', gift: false }, { seat: 'B', slot: 0, item: 'simit', gift: true }]
  for (const page of [ali, vera]) expect((await readMatch(page, id)).match).toMatchObject({ revision: 1, treats })

  // Kalan 5 altın hiçbir ikrama yetmez. Yenilenen sayfada masa ve altın aynıdır.
  await ali.reload()
  await expect(ali.locator('[data-hazir="true"]')).toBeVisible({ timeout: 20_000 })
  await ali.getByRole('button', { name: 'Masaya ikram söyle' }).click()
  const menu = ali.getByRole('dialog', { name: 'Masaya ikram söyle' })
  await expect(menu.getByText('5 altın', { exact: true })).toBeVisible()
  await expect(menu.getByRole('button', { name: /söyle,/ })).toBeDisabled()
  expect(await getDatabase().select({ gold: wallets.gold }).from(wallets).where(eq(wallets.userId, people[0].id))).toEqual([{ gold: 5 }])
  await vera.context().close()
})

test('hazır söz iki ekranda kendi dilinde çıkar, beş saniye dolmadan yenisi gitmez', async ({ page: ali, browser }) => {
  const vera = await openVera(browser)
  const id = await seatAt([ali, vera], await newPair(ali, vera), [{ type: 'opening', dice: { A: 6, B: 4 } }])
  const bubble = (page: Page, side: 'sen' | 'rakip') => page.locator(`[data-taraf="${side}"] [data-soz]`)
  await ali.getByRole('button', { name: 'Söz gönder' }).click()
  await ali.getByRole('button', { name: 'Bol şans!' }).click()
  await expect(bubble(ali, 'sen')).toHaveText('Sen: Bol şans!')
  await expect(ali.getByRole('button', { name: 'Yeni söz için biraz bekle' })).toHaveAttribute('aria-disabled', 'true')
  await expect(bubble(vera, 'rakip')).toHaveText('Соперник: Удачи!', { timeout: 15_000 })

  await vera.getByRole('button', { name: 'Отправить реплику' }).click()
  await vera.getByRole('button', { name: 'Смех' }).click()
  await expect(bubble(ali, 'rakip').getByRole('img', { name: 'Kahkaha' })).toBeVisible({ timeout: 15_000 })

  // Düğme atlansa da süreyi sunucu tutar.
  const early = await vera.evaluate(async match => {
    const response = await fetch(`/api/matches/${match}/says`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ say: 'ates' }) })
    return [response.status, ((await response.json()) as { hata: string }).hata]
  }, id)
  expect(early).toEqual([429, 'sozErken'])
  for (const page of [ali, vera]) expect((await readMatch(page, id)).match).toMatchObject({ revision: 1, says: [{ say: 'bol-sans', no: 1 }, { say: 'kahkaha', no: 1 }] })
  await vera.context().close()
})
