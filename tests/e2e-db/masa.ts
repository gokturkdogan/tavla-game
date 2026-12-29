import { randomUUID } from 'node:crypto'
import { expect, type Page } from '@playwright/test'
import { inArray } from 'drizzle-orm'
import { colors, legalTurns, pipCount, type Color, type GameState } from '@/game'
import type { MatchEvent, MatchView, Rematch } from '@/play/match-view'
import { getDatabase, transact } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { startMatch } from '@/server/match/run'
import { createMatch, databaseNow, lockMatch, recordEvents } from '@/server/match/store'
import { join, newEmail, newName, texts } from './yardimci'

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

/** Sayfanın oturumuyla tek komut. */
export const command = (page: Page, id: string, body: object) => page.evaluate(async ([id, body]) => {
  const response = await fetch(`/api/matches/${id}/commands`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
  return { status: response.status, match: (await response.json() as { match: MatchView }).match }
}, [id, JSON.stringify({ commandId: randomUUID(), ...body })] as const)

/** Sıradaki oyuncu kendi oturumundan `count` karar gönderir. Son sürümü döndürür. */
export async function advance(id: string, players: Record<Color, Page>, count: number): Promise<number> {
  let { match } = await readMatch(players.A, id)
  for (let i = 0; i < count; i++) {
    const { state, revision } = match
    if (state.phase !== 'roll' && state.phase !== 'move') throw new Error('Maç beklenmedik biçimde bitti')
    const body = state.phase === 'roll' ? { type: 'roll' } : { type: 'submitTurn', steps: legalTurns(state.board, state.player, state.dice)[0] }
    const answer = await command(players[state.player], id, { ...body, expectedRevision: revision })
    expect(answer.status).toBe(200)
    match = answer.match
  }
  return match.revision
}

/** Ekranlar sunucunun son sürümünde durur ve iki oyuncunun kalan yolunu aynı gösterir. Son görüntüyü döndürür. */
export async function expectSynced(id: string, screens: readonly Page[], timeout = 15_000): Promise<MatchView> {
  const { match } = await readMatch(screens[0]!, id)
  const pips = colors.map(color => pipCount(match.state.board, color)).sort((a, b) => a - b)
  await Promise.all(screens.map(async screen => {
    await expect(screen.locator(`main[data-surum="${match.revision}"]`)).toBeVisible({ timeout })
    const shown = (await screen.locator('main strong + small').allInnerTexts()).map(text => Number(/(\d+) (?:adım|шаг)/.exec(text)![1]))
    expect(shown.sort((a, b) => a - b)).toEqual(pips)
  }))
  return match
}

/** Zarı testin seçtiği olaylar, sunucunun kendi yazma yolundan geçer. Kurala uymayan olay yazılmaz. */
export const record = (id: string, events: (state: GameState) => readonly MatchEvent[]) => transact(getDatabase(), async tx => {
  const match = (await lockMatch(tx, id))!
  return recordEvents(tx, match, events(match.state), await databaseNow(tx))
})

export type Account = { readonly id: string; readonly email: string; readonly name: string }

/** Biri Türkçe, diğeri Rusça iki yeni hesap. */
export async function newPair(ali: Page, vera: Page): Promise<[Account, Account]> {
  const people = [{ email: newEmail(), name: newName('Ali ') }, { email: newEmail(), name: newName('Вера ') }] as const
  await Promise.all([join(ali, people[0].email, people[0].name), join(vera, people[1].email, people[1].name, texts.ru)])
  const rows = await getDatabase().select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, people.map(({ email }) => email)))
  return people.map(person => ({ ...person, id: rows.find(row => row.email === person.email)!.id })) as [Account, Account]
}

/** Verilen olaylarla başlayan maçı açıp iki ekranı masaya oturtur. */
export async function seatAt(pages: readonly [Page, Page], people: readonly [Account, Account], events: readonly MatchEvent[]): Promise<string> {
  const id = await transact(getDatabase(), async tx => {
    const id = await createMatch(tx, { A: people[0].id, B: people[1].id })
    await recordEvents(tx, (await lockMatch(tx, id))!, events, await databaseNow(tx))
    return id
  })
  await Promise.all(pages.map(page => page.goto(`/mac/${id}`)))
  await expectSynced(id, pages, 30_000)
  return id
}

/** Yeni iki hesapla maç açar, iki ekranı masaya oturtur. A ilk sayfadır. */
export async function seatTwo(ali: Page, vera: Page): Promise<string> {
  const emails = [newEmail(), newEmail()] as const
  await Promise.all([join(ali, emails[0], newName('Ali ')), join(vera, emails[1], newName('Vera '))])
  const database = getDatabase()
  const rows = await database.select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, [...emails]))
  const [A, B] = emails.map(email => rows.find(row => row.email === email)!.id) as [string, string]
  const { id } = await transact(database, tx => startMatch(tx, { A, B }))
  await Promise.all([ali, vera].map(page => page.goto(`/mac/${id}`)))
  await expectSynced(id, [ali, vera], 30_000)
  return id
}
