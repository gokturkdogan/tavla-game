import { randomUUID } from 'node:crypto'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { inArray } from 'drizzle-orm'
import { applyAction, initialState, legalTurns, pipCount, type Action, type Die, type GameState, type Step } from '@/game'
import type { MatchEvent } from '@/play/match-view'
import { getDatabase } from '@/server/db/client'
import { matchTreats, user, wallets } from '@/server/db/schema'
import { takeItem } from '@/server/shop/store'
import { HOOKAH_SLOT, treatPrices, type ItemId, type TreatId } from '@/shop'
import { join, newEmail, texts } from '../e2e-db/yardimci'
import { readMatch, resign, seatAt, table, type Account } from '../e2e-db/masa'
import { settingsButton, settingsPanel } from '../e2e/yardimci'
import { seeded } from '../game/yardimci'
import { develop, film, type Track } from './film'

// Görüntüler gerçek üretim derlemesinden, iki ayrı oturumdan gelir. Örnek konumlar sunucunun kendi yazma yolundan kurulur, kayıttaki zarları sunucu atar.
test.describe.configure({ mode: 'serial', timeout: 120_000 })

/** Kodlama uzun sürer ve oyuncunun süresini tüketir. Bütün sahneler çekildikten sonra birlikte yapılır. */
const reels: (() => Promise<void>)[] = []
const keep = (name: string, tracks: readonly Track[], from: number, to = Date.now()) => { reels.push(() => develop(media(name), tracks, { from, to })) }
const media = (name: string) => new URL(`../../docs/media/${name}.webp`, import.meta.url).pathname
const ready = (page: Page) => expect(page.locator('[data-hazir="true"] canvas')).toHaveCount(1, { timeout: 30_000 })
let ali: Page
let vera: Page
let people: [Account, Account]

test.beforeAll(async ({ browser }) => {
  const open = async (browser: Browser, locale: string) => (await browser.newContext({ ...test.info().project.use, locale, serviceWorkers: 'block' })).newPage()
  ali = await open(browser, 'tr-TR')
  vera = await open(browser, 'ru-RU')
  const accounts = [{ email: newEmail(), name: 'Ali' }, { email: newEmail(), name: 'Вера' }] as const
  await join(ali, accounts[0].email, accounts[0].name)
  await join(vera, accounts[1].email, accounts[1].name, texts.ru)
  const rows = await getDatabase().select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, accounts.map(({ email }) => email)))
  people = accounts.map(account => ({ ...account, id: rows.find(row => row.email === account.email)!.id })) as [Account, Account]
  await getDatabase().insert(wallets).values(people.map(({ id }, i) => ({ userId: id, gold: 20_000, points: [1840, 2310][i]! })))
  await wearAll(0, ['pul-neon', 'zar-neon', 'tahta-neon', 'robot', 'cerceve-neon', 'isim-gokkusagi'])
  await wearAll(1, ['pul-gul', 'zar-gul', 'tahta-gul', 'anka', 'cerceve-gul', 'isim-pembe'])
})
test.afterAll(async () => {
  test.setTimeout(180_000)
  await Promise.all([ali, vera].map(page => page?.context().close()))
  await Promise.all(reels.map(reel => reel()))
})

/** Sırası gelen oyuncunun ekranından, izlenebilir hızda bir tur. */
async function play(page: Page, t: (typeof table)['tr'], pause = 550) {
  const done = page.getByRole('button', { name: t.confirm, disabled: false })
  const option = page.getByRole('group', { name: t.options }).getByRole('button').first()
  for (let taps = 0; taps < 16; taps++) {
    await expect(done.or(option).first()).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(pause)
    if (await done.isVisible()) return done.click()
    // Odak verilmez, yoksa klavye oyuncusunun çerçevesi görüntüye girer.
    await option.dispatchEvent('click')
  }
  throw new Error('Tur tamamlanamadı')
}
const portrait = { width: 390, height: 844 }
/** Masa yatayda daha büyük görünür. */
const landscape = { width: 844, height: 390 }

/** Oyuncunun aynı anda tek maçı olur, önceki sahne kapanmadan yenisi açılmaz. */
async function scene(size: { width: number; height: number }, events: readonly MatchEvent[]): Promise<string> {
  const open = /\/mac\/(.+)$/.exec(ali.url())?.[1]
  if (open && !(await readMatch(ali, open)).match.ending) await resign(ali, open)
  await Promise.all([ali, vera].map(page => page.setViewportSize(size)))
  return seatAt([ali, vera], people, events)
}
/** Oyuncu ürünleri dükkânın kendi yazma yolundan alır ve takar. */
async function wearAll(player: 0 | 1, items: readonly ItemId[]) {
  for (const item of items) await takeItem(getDatabase(), people[player].id, item)
}
/** Masa önceden kurulmuş gibi başlar: ikramlar siparişle değil doğrudan kayıtla gelir. */
async function serve(matchId: string, treats: Readonly<Record<'A' | 'B', readonly [TreatId, TreatId, TreatId]>>) {
  const rows = (['A', 'B'] as const).flatMap(seat => treats[seat].map((itemId, i) => ({ matchId, seat, slot: i === 2 ? HOOKAH_SLOT : i, itemId, price: treatPrices[itemId], commandId: randomUUID() })))
  await getDatabase().insert(matchTreats).values(rows)
  await Promise.all([ali, vera].map(page => page.reload()))
}
const revisionOf = async (id: string) => (await readMatch(ali, id)).match.revision
const shows = (page: Page, revision: number) => expect(page.locator(`main[data-surum="${revision}"]`)).toBeVisible({ timeout: 15_000 })

/** Ali kırarak ilerler, Vera rastgele oynar. Ali'nin yalnız 1. hanede pulu kalınca durur, gelen her zar oyunu marsla bitirir. */
function untilMars(): MatchEvent[] {
  const act = (state: GameState, action: Action) => {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error('Olay uymuyor')
    return result.state
  }
  const random = seeded(1)
  const events: Action[] = [{ type: 'opening', dice: { A: 6, B: 4 } }]
  let state = act(initialState, events[0]!)
  while (state.phase === 'roll' || state.phase === 'move') {
    const { board, player } = state
    if (state.phase === 'roll' && player === 'A' && board.off.B === 0 && board.points.every((count, i) => count <= 0 || i === 0)) return events
    let action: Action
    if (state.phase === 'roll') action = { type: 'roll', player, dice: random.dice() }
    else {
      const before = state
      const score = (steps: readonly Step[]) => {
        const { board } = act(before, { type: 'turn', player, steps })
        return pipCount(board, 'B') - pipCount(board, 'A') / 10 - 2 * board.points.filter(count => count === 1).length
      }
      const turns = legalTurns(board, player, state.dice)
      action = { type: 'turn', player, steps: player === 'B' ? random.pick(turns) : turns.slice(0, 40).reduce((best, steps) => (score(steps) > score(best) ? steps : best)) }
    }
    events.push(action)
    state = act(state, action)
  }
  throw new Error('Mars konumu bulunamadı')
}

test('açılış · kamera tanıtımı ve başlama zarı', async () => {
  await scene(landscape, [{ type: 'opening', dice: { A: 6, B: 4 } }])
  const stop = await film(ali)
  await ali.reload()
  await ready(ali)
  const from = Date.now()
  await ali.waitForTimeout(6500)
  keep('opening', [await stop()], from)
})

test('iki telefon · zar, hamle ve karşı ekran', async () => {
  const id = await scene(portrait, [{ type: 'opening', dice: { A: 6, B: 4 } }])
  await serve(id, { A: ['cay', 'baklava', 'nargile-elma'], B: ['kahve', 'lokum', 'nargile-gul'] })
  await Promise.all([ali, vera].map(ready))
  await ali.waitForTimeout(4500)
  const stops = await Promise.all([ali, vera].map(film))
  const from = Date.now()
  await ali.waitForTimeout(400)
  await play(ali, table.tr)
  await expect.poll(() => revisionOf(id)).toBeGreaterThan(1)
  await vera.getByRole('button', { name: table.ru.roll, disabled: false }).click({ timeout: 15_000 })
  await vera.waitForTimeout(1500)
  await play(vera, table.ru)
  await vera.waitForTimeout(600)
  await shows(ali, await revisionOf(id))
  await ali.waitForTimeout(2200)
  keep('two-phones', await Promise.all(stops.map(stop => stop())), from)
})

test('kırma · Rusça ekranda açık pul bara gider', async () => {
  await wearAll(1, ['pul-yildiz', 'zar-galaksi', 'tahta-uzay'])
  const step = (from: number, to: number, die: Die) => ({ from, to, die })
  await scene(landscape, [
    { type: 'opening', dice: { A: 2, B: 1 } },
    { type: 'turn', player: 'A', steps: [step(13, 11, 2), step(6, 5, 1)] },
    { type: 'roll', player: 'B', dice: [4, 3] },
  ])
  await ready(vera)
  await vera.waitForTimeout(4500)
  const stop = await film(vera)
  const from = Date.now()
  await vera.waitForTimeout(700)
  await vera.getByRole('button', { name: 'Пойти с пункта 24' }).dispatchEvent('click')
  await vera.waitForTimeout(900)
  await vera.getByRole('group', { name: 'Куда можно пойти' }).getByRole('button', { name: /Пункт 20.*Бьёт/ }).dispatchEvent('click')
  await vera.waitForTimeout(900)
  await play(vera, table.ru)
  await vera.waitForTimeout(1500)
  keep('hit', [await stop()], from)
})

test('mars · son pullar toplanır, sonuç açılır', async () => {
  await wearAll(0, ['pul-ejder', 'zar-alev', 'tahta-ejder', 'ejder', 'cerceve-alev', 'isim-alev'])
  await scene(landscape, untilMars())
  await ready(ali)
  await ali.waitForTimeout(4500)
  const stop = await film(ali)
  const from = Date.now()
  await ali.waitForTimeout(500)
  await ali.getByRole('button', { name: table.tr.roll, disabled: false }).click()
  await ali.waitForTimeout(1500)
  await play(ali, table.tr)
  await expect(ali.getByRole('heading', { name: table.tr.won })).toBeVisible({ timeout: 15_000 })
  await ali.waitForTimeout(3000)
  keep('gammon', [await stop()], from)
})

test('dil · lobi Türkçeden Rusçaya geçer', async () => {
  await ali.setViewportSize(portrait)
  await ali.goto('/')
  await expect(ali.getByRole('heading', { name: texts.tr.lobby })).toBeVisible()
  await ali.waitForLoadState('networkidle')
  const stop = await film(ali)
  await ali.waitForTimeout(300)
  const from = Date.now()
  await ali.waitForTimeout(900)
  await settingsButton(ali).click()
  await ali.waitForTimeout(900)
  await ali.locator('button[lang=ru]').click()
  await ali.waitForTimeout(900)
  await ali.locator('dialog[open] h2 + button').click()
  await expect(settingsPanel(ali)).toBeHidden()
  await expect(ali.getByRole('heading', { name: texts.ru.lobby })).toBeVisible()
  await ali.waitForTimeout(1500)
  keep('languages', [await stop()], from)
})

test('dükkân · tahta döner, zar atılır, alınan takılır', async () => {
  await ali.setViewportSize(portrait)
  await ali.goto('/profil')
  const shelf = (name: string) => ali.getByRole('group', { name: 'Ürünleri süz' }).getByRole('button', { name, exact: true })
  const show = async (name: string) => {
    await ali.getByRole('listitem').getByRole('button', { name }).dispatchEvent('click')
    return ali.getByRole('dialog', { name })
  }
  await shelf('Tahtalar').click()
  await ali.waitForLoadState('networkidle')
  const stop = await film(ali)
  await ali.waitForTimeout(300)
  const from = Date.now()
  await ali.waitForTimeout(900)
  let box = await show('İznik çinisi')
  await ali.waitForTimeout(3400)
  await box.getByRole('button', { name: /karşılığında al$/ }).dispatchEvent('click')
  await ali.waitForTimeout(1300)
  await ali.keyboard.press('Escape')
  await ali.waitForTimeout(500)
  await shelf('Zarlar').dispatchEvent('click')
  await ali.waitForTimeout(700)
  box = await show('Yıldırım')
  await ali.waitForTimeout(2600)
  await box.getByRole('button', { name: /karşılığında al$/ }).dispatchEvent('click')
  await ali.waitForTimeout(1500)
  keep('shop', [await stop()], from)
})
