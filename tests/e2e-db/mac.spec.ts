import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { inArray } from 'drizzle-orm'
import { legalTurns } from '@/game'
import { getDatabase, transact } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { startMatch } from '@/server/match/run'
import type { MatchView } from '@/play/match-view'
import { join, newEmail, newName, texts } from './yardimci'

/** İstek sayfanın içinden gider: çerez, Origin ve önbellek davranışı tarayıcının kendisinindir. */
const api = (page: Page, path: string, body?: object) => page.evaluate(async ([path, body]) => {
  const response = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined)
  return { status: response.status, cache: response.headers.get('cache-control'), body: await response.json() as { match: MatchView; hata?: string } }
}, [path, body] as const)

test('iki ayrı hesap üretim derlemesinde aynı maçı oynar', async ({ browser }) => {
  const [emails, names] = [[newEmail(), newEmail()], [newName('Ali '), newName('Vera ')]]
  const [ali, vera, guest] = await Promise.all(['tr-TR', 'ru-RU', 'tr-TR'].map(async locale => (await browser.newContext({ locale })).newPage())) as [Page, Page, Page]
  await Promise.all([join(ali, emails[0]!, names[0]!), join(vera, emails[1]!, names[1]!, texts.ru), guest.goto('/')])

  // Eşleşme ayrı denenir (kuyruk.spec.ts, davet.spec.ts). Burada renkler belli olsun diye maç doğrudan açılır.
  const database = getDatabase()
  const rows = await database.select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, emails))
  const idOf = (email: string) => rows.find(row => row.email === email)!.id
  const { id } = await transact(database, tx => startMatch(tx, { A: idOf(emails[0]!), B: idOf(emails[1]!) }))
  const path = `/api/matches/${id}`
  expect(await api(guest, path)).toMatchObject({ status: 401, body: { hata: 'oturumYok' } })

  const pages = { A: ali, B: vera }
  const first = await api(ali, path)
  expect(first.cache).toBe('no-store')
  let { match } = first.body
  expect([match.players.A.name, match.players.B.name]).toEqual(names)
  for (let turns = 0; turns < 10;) {
    const { state, revision } = match
    if (state.phase !== 'roll' && state.phase !== 'move') throw new Error('Maç beklenmedik biçimde bitti')
    const type = state.phase === 'roll' ? 'roll' : 'submitTurn'
    const command = { type, commandId: randomUUID(), expectedRevision: revision, ...(state.phase === 'move' && { steps: legalTurns(state.board, state.player, state.dice)[0] }) }
    // Çift tıklama aynı kimlikle iki istek gönderir.
    const replies = await Promise.all([api(pages[state.player], `${path}/commands`, command), api(pages[state.player], `${path}/commands`, command)])
    for (const reply of replies) expect(reply).toMatchObject({ status: 200, cache: 'no-store', body: { match: { revision: revision + 1 } } })
    match = replies[0].body.match
    const seen = await api(pages[state.player === 'A' ? 'B' : 'A'], path)
    expect(seen.body.match).toMatchObject({ revision: match.revision, state: match.state, last: match.last })
    if (type === 'submitTurn') turns++
  }

  const resigned = await api(vera, `${path}/commands`, { type: 'resign', commandId: randomUUID(), expectedRevision: match.revision })
  expect(resigned.body.match.ending).toEqual({ winner: 'A', kind: 'mars', points: 2, reason: 'resign' })
  expect((await api(ali, path)).body.match).toMatchObject({ revision: match.revision + 1, seat: 'A', ending: resigned.body.match.ending, remainingMs: null })
  expect(await api(ali, `${path}/commands`, { type: 'roll', commandId: randomUUID(), expectedRevision: match.revision + 1 })).toMatchObject({ status: 409, body: { hata: 'macBitti' } })
})
