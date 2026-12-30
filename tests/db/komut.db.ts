import { randomUUID } from 'node:crypto'
import { asc, eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { encodeState, legalTurns, type Color, type Die, type Step } from '@/game'
import { matchPolicy } from '@/match-policy'
import type { MatchView } from '@/play/match-view'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { commandReceipts, matchEvents, matches, playerSlots } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { silent } from '@/server/live/notify'
import { serve } from '@/server/http'
import { getMatch, postCommand } from '@/server/match/api'
import { settleOverdue, startMatch } from '@/server/match/run'
import { replayMatch } from '@/server/match/store'
import { seeded } from '../game/yardimci'
import { testDatabase } from './ortam'

const dice = vi.hoisted(() => ({ next: (): number => { throw new Error('Zar hazırlanmadı') }, count: 0 }))
vi.mock('@/server/match/dice', () => ({ rollDie: () => { dice.count++; return dice.next() } }))
const load = (...values: Die[]) => { dice.next = () => { const value = values.shift(); if (!value) throw new Error('Fazladan zar istendi'); return value } }

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
let services: Services
let count = 0

type Reply = { status: number; body: { match: MatchView; hata?: string }; headers: Headers }
type Player = Awaited<ReturnType<typeof signUp>>

/** Kodla giriş yapmış ayrı bir hesap. İstekler gerçek oturum çereziyle rota işleyicilerinden geçer. */
async function signUp({ profile = true } = {}) {
  const email = `masa${++count}@example.test`
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  const name = 'Oyuncu ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join('')
  if (profile) await writeProfile(services.database, response.user.id, { ad: name, avatar: 'tilki', dil: 'tr' })
  const cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  const call = async (handler: typeof getMatch, id: string, body?: object, own = services): Promise<Reply> => {
    const request = new Request(`${baseUrl}/api/matches/${id}`, {
      method: body ? 'POST' : 'GET', headers: { cookie, origin: baseUrl, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }),
    })
    const result = await serve(() => handler(own, request, id))
    return { status: result.status, headers: result.headers, body: await result.json() as Reply['body'] }
  }
  return { userId: response.user.id, email, name, get: (id: string) => call(getMatch, id), post: (id: string, body: object, own?: Services) => call(postCommand, id, body, own) }
}

const command = (type: 'roll' | 'resign' | 'checkTimeout', expectedRevision: number, commandId: string = randomUUID()) => ({ type, expectedRevision, commandId })
const submit = (steps: readonly Step[], expectedRevision: number, commandId: string = randomUUID()) => ({ type: 'submitTurn', steps, expectedRevision, commandId })

let ali: Player, vera: Player, id: string
beforeEach(async () => {
  services = { database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret), mailer: null, provider: null, notify: silent, push: null, later: () => {}, baseUrl };
  [ali, vera] = [await signUp(), await signUp()]
  load(3, 1)
  id = (await transact(db.app, tx => startMatch(tx, { A: ali.userId, B: vera.userId }))).id
  dice.count = 0
})

const opening: Step[] = [{ from: 8, to: 5, die: 3 }, { from: 6, to: 5, die: 1 }]
const row = async (matchId = id) => (await db.app.select().from(matches).where(eq(matches.id, matchId)))[0]!
const events = (matchId = id) => db.app.select().from(matchEvents).where(eq(matchEvents.matchId, matchId)).orderBy(asc(matchEvents.revision))
const receipts = () => db.app.$count(commandReceipts, eq(commandReceipts.scope, `match:${id}`))
const expireIn = (ms: number) => db.app.execute(sql`update matches set deadline_at = date_trunc('milliseconds', clock_timestamp()) + ${ms} * interval '1 millisecond' where id = ${id}`)
/** Kayıtlı durum, sürüm ve sonuç yalnız olaylardan aynen çıkmalıdır. */
async function expectReplayable(matchId = id) {
  const [saved, replayed] = [await row(matchId), await replayMatch(db.app, matchId)]
  expect({ state: encodeState(replayed.state), revision: replayed.revision, winner: replayed.ending?.winner ?? null, kind: replayed.ending?.kind ?? null, reason: replayed.ending?.reason ?? null })
    .toEqual({ state: saved.state, revision: saved.revision, winner: saved.winner, kind: saved.winKind, reason: saved.endReason })
}

describe('maçın başlaması ve görünümü', () => {
  test('açılış sunucuda atılır, büyük atan hareket eder, süre açılışla başlar', async () => {
    const [mine, theirs] = [await ali.get(id), await vera.get(id)]
    expect(mine.headers.get('cache-control')).toBe('no-store')
    expect(mine.body.match).toMatchObject({
      id, revision: 1, seat: 'A', ending: null, state: { phase: 'move', player: 'A', dice: [3, 1] }, last: { type: 'opening', dice: { A: 3, B: 1 } }, roll: { id: 1, dice: [3, 1], colors: ['A', 'B'] },
      players: { A: { name: ali.name, avatar: 'tilki' }, B: { name: vera.name, avatar: 'tilki' } },
    })
    expect(mine.body.match.remainingMs).toBeGreaterThan(matchPolicy.turnSeconds * 1000 - 5_000)
    expect(mine.body.match.remainingMs).toBeLessThanOrEqual(matchPolicy.turnSeconds * 1000)
    expect({ ...theirs.body.match, remainingMs: 0 }).toEqual({ ...mine.body.match, seat: 'B', remainingMs: 0 })
    for (const secretValue of [ali.email, vera.email, ali.userId, vera.userId]) expect(JSON.stringify([mine.body, theirs.body])).not.toContain(secretValue)
  })

  test('eşit açılış yeniden atılır ve kayıtta kalır', async () => {
    const [first, second] = [await signUp(), await signUp()]
    load(4, 4, 2, 2, 1, 6)
    const match = await transact(db.app, tx => startMatch(tx, { A: first.userId, B: second.userId }))
    expect(match).toMatchObject({ revision: 3, state: { phase: 'move', player: 'B', dice: [1, 6] } })
    expect((await events(match.id)).map(event => event.type)).toEqual(['opening', 'opening', 'opening'])
    await expectReplayable(match.id)
  })

  test('üçüncü hesap, yok maç, oturumsuz ve profilsiz istek içeri giremez', async () => {
    const [third, unfinished] = [await signUp(), await signUp({ profile: false })]
    for (const target of [id, randomUUID(), 'bozuk']) {
      expect(await third.get(target)).toMatchObject({ status: 404, body: { hata: 'macYok' } })
      expect(await third.post(target, command('resign', 1))).toMatchObject({ status: 404, body: { hata: 'macYok' } })
    }
    // Sorguda koltuk aranır, profilsiz hesabın koltuğu olamaz. Profil yalnız komutta ayrıca istenir.
    expect(await unfinished.get(id)).toMatchObject({ status: 404, body: { hata: 'macYok' } })
    expect(await unfinished.post(id, command('resign', 1))).toMatchObject({ status: 403, body: { hata: 'profilEksik' } })
    const guest = (headers: Record<string, string>, handler = postCommand) => serve(() => handler(services, new Request(baseUrl, { method: 'POST', headers, body: JSON.stringify(command('resign', 1)) }), id))
    expect((await guest({ origin: baseUrl, 'content-type': 'application/json' })).status).toBe(401)
    expect((await guest({ origin: 'https://kotu.test', 'content-type': 'application/json' })).status).toBe(403)
    expect(await row()).toMatchObject({ revision: 1, status: 'active' })
  })
})

describe('zar ve tur', () => {
  test('tur işlenir, sıra ve süre rakibe geçer, zar süreyi uzatmaz', async () => {
    await expireIn(20_000)
    const played = await ali.post(id, submit(opening, 1))
    expect(played).toMatchObject({ status: 200, body: { match: { revision: 2, state: { phase: 'roll', player: 'B' }, last: { type: 'turn', player: 'A', steps: opening } } } })
    expect(played.body.match.remainingMs).toBe(matchPolicy.turnSeconds * 1000)

    await expireIn(20_000)
    const { deadlineAt } = await row()
    load(6, 5)
    const rolled = await vera.post(id, command('roll', 2))
    expect(rolled).toMatchObject({ status: 200, body: { match: { revision: 3, state: { phase: 'move', player: 'B', dice: [6, 5] } } } })
    expect((await row()).deadlineAt).toEqual(deadlineAt)
    expect(rolled.body.match.remainingMs).toBeLessThanOrEqual(20_000)
    await expectReplayable()
  })

  test('hamlesiz zar kaydedilir, sıra kendiliğinden döner ve yeni süre başlar', async () => {
    // B'nin barda pulu var, giriş haneleri 6 ve 5 kapalı.
    const board = { points: Array.from({ length: 24 }, (_, i) => ({ 4: 2, 5: 2, 7: 11, 18: -14 } as Record<number, number>)[i] ?? 0), bar: { A: 0, B: 1 }, off: { A: 0, B: 0 } }
    await db.app.update(matches).set({ state: encodeState({ phase: 'roll', board, player: 'B' }) }).where(eq(matches.id, id))
    await expireIn(5_000)
    load(6, 5)
    expect(await vera.post(id, command('roll', 1))).toMatchObject({
      status: 200, body: { match: { revision: 2, state: { phase: 'roll', player: 'A' }, last: { type: 'roll', player: 'B', dice: [6, 5] }, remainingMs: matchPolicy.turnSeconds * 1000 } },
    })
  })

  test('sıra dışı, eksik ve yasak istek hiçbir şey yazmaz', async () => {
    const before = await row()
    const illegal: Step[] = [{ from: 8, to: 5, die: 3 }, { from: 13, to: 8, die: 1 }]
    for (const [player, body, status, hata] of [
      [vera, submit(opening, 1), 409, 'hamleSirasi'], [vera, command('roll', 1), 409, 'hamleSirasi'], [ali, command('roll', 1), 409, 'hamleSirasi'],
      [ali, submit([], 1), 422, 'hamleGecersiz'], [ali, submit(opening.slice(0, 1), 1), 422, 'hamleGecersiz'], [ali, submit(illegal, 1), 422, 'hamleGecersiz'],
      [ali, submit(opening, 0), 409, 'macDegisti'],
    ] as const) expect(await player.post(id, body)).toMatchObject({ status, body: { hata, match: { revision: 1 } } })
    for (const extra of [{ dice: [6, 6] }, { board: {} }, { points: 3 }, { now: 0 }]) expect((await ali.post(id, { ...submit(opening, 1), ...extra })).status).toBe(400)
    expect([await row(), (await events()).length, await receipts(), dice.count]).toEqual([before, 1, 0, 0])
  })
})

describe('tekrar ve yarış', () => {
  beforeEach(async () => { await ali.post(id, submit(opening, 1)); load(6, 5) })

  test('aynı kimlikle eşzamanlı zar tek kez atılır, hepsi aynı sonucu alır', async () => {
    const roll = command('roll', 2)
    const replies = await Promise.all(Array.from({ length: 6 }, () => vera.post(id, roll)))
    for (const reply of replies) expect(reply).toMatchObject({ status: 200, body: { match: { revision: 3, state: { dice: [6, 5] } } } })
    expect([dice.count, (await events()).length]).toEqual([2, 3])
  })

  test('iki sekmenin ayrı kimlikli isteğinden yalnız biri uygulanır, öteki güncel maçı alır', async () => {
    const replies = await Promise.all([vera.post(id, command('roll', 2)), vera.post(id, command('roll', 2))])
    expect(replies.map(reply => reply.status).sort()).toEqual([200, 409])
    for (const reply of replies) expect(reply.body.match).toMatchObject({ revision: 3, state: { dice: [6, 5] } })
    expect(replies.find(reply => reply.status === 409)!.body.hata).toBe('macDegisti')
    expect(dice.count).toBe(2)
  })

  test('kayıp yanıttan sonraki tekrar, maç ilerlemiş olsa da eski görüntü döndürmez', async () => {
    const roll = command('roll', 2)
    const first = await vera.post(id, roll)
    const [steps] = legalTurns((first.body.match.state).board, 'B', [6, 5])
    await vera.post(id, submit(steps!, 3))
    expect(await vera.post(id, roll)).toMatchObject({ status: 200, body: { match: { revision: 4, last: { type: 'turn', player: 'B' }, roll: { id: 3, colors: ['B', 'B'] } } } })
    expect([dice.count, (await events()).length]).toEqual([2, 4])
  })

  test('aynı kimlik farklı gövdeyle çatışmadır, başka oyuncunun aynı kimliği bağımsızdır', async () => {
    const roll = command('roll', 2)
    await vera.post(id, roll)
    expect(await vera.post(id, { ...roll, type: 'resign' })).toMatchObject({ status: 409, body: { hata: 'beklenmeyen', match: { revision: 3, ending: null } } })
    expect(await ali.post(id, command('resign', 3, roll.commandId))).toMatchObject({ status: 200, body: { match: { ending: { winner: 'B', reason: 'resign' } } } })
  })

  test('commit başarısızsa başarı yanıtı dönmez ve iz kalmaz', async () => {
    const before = [await row(), (await events()).length, await receipts()]
    const failing = Object.create(db.app, { transaction: { value: (work: Parameters<typeof db.app.transaction>[0]) => db.app.transaction(async tx => { await work(tx); throw new Error('bağlantı koptu') }) } }) as typeof db.app
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const roll = command('roll', 2)
    expect(await vera.post(id, roll, { ...services, database: failing })).toEqual({ status: 500, headers: expect.anything(), body: { hata: 'beklenmeyen' } })
    log.mockRestore()
    expect([await row(), (await events()).length, await receipts()]).toEqual(before)
    load(2, 1)
    expect(await vera.post(id, roll)).toMatchObject({ status: 200, body: { match: { state: { dice: [2, 1] } } } })
  })
})

describe('süre ve teslim', () => {
  test('geç hamle kaybı bir kez kalıcılaştırır, hata yanıtı kaydı geri almaz', async () => {
    await expireIn(0)
    const late = submit(opening, 1)
    const lost = { revision: 2, state: { phase: 'move' }, ending: { winner: 'B', kind: 'mars', points: 2, reason: 'timeout' }, last: { type: 'timeout', player: 'A' }, remainingMs: null }
    expect(await ali.post(id, late)).toMatchObject({ status: 409, body: { hata: 'sureDoldu', match: lost } })
    expect(await ali.post(id, late)).toMatchObject({ status: 409, body: { hata: 'macDegisti', match: lost } })
    expect(await vera.post(id, command('checkTimeout', 2))).toMatchObject({ status: 409, body: { hata: 'macBitti', match: lost } })
    expect(await row()).toMatchObject({ status: 'finished', endReason: 'timeout', points: 2, deadlineAt: null })
    expect([(await events()).length, await db.app.$count(playerSlots, eq(playerSlots.matchId, id))]).toEqual([2, 0])
    await expectReplayable()
  })

  test('kilidi beklerken dolan süre de geç sayılır', async () => {
    await expireIn(250)
    const [locked, release] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    const held = transact(db.app, async tx => {
      await tx.execute(sql`select 1 from matches where id = ${id} for update`)
      locked.resolve()
      await release.promise
    })
    await locked.promise
    const waiting = ali.post(id, submit(opening, 1))
    await new Promise(resolve => setTimeout(resolve, 400))
    release.resolve()
    await held
    expect(await waiting).toMatchObject({ status: 409, body: { hata: 'sureDoldu' } })
  })

  test('erken süre kontrolü ve salt okunur sorgu hiçbir şey değiştirmez', async () => {
    const before = await row()
    const early = await vera.post(id, command('checkTimeout', 1))
    expect(early).toMatchObject({ status: 200, body: { match: { revision: 1, ending: null } } })
    expect(early.body.match.remainingMs).toBeGreaterThan(0)
    expect([await row(), await receipts()]).toEqual([before, 0])
    await expireIn(-60_000)
    const overdue = await row()
    expect((await ali.get(id)).body.match).toMatchObject({ revision: 1, ending: null, remainingMs: 0 })
    expect(await row()).toEqual(overdue)
  })

  test('eşzamanlı teslim ve süre kontrolü tek sonuç bırakır', async () => {
    for (const ms of [-5, 0, 4, 8, 12, 60_000]) {
      const [first, second] = [await signUp(), await signUp()]
      load(3, 1)
      id = (await transact(db.app, tx => startMatch(tx, { A: first.userId, B: second.userId }))).id
      await expireIn(ms)
      const replies = await Promise.all([second.post(id, command('resign', 1)), first.post(id, command('checkTimeout', 1)), second.post(id, command('checkTimeout', 1))])
      const saved = await row()
      const label = `süre ${ms} ms · ${replies.map(reply => `${reply.status} ${reply.body.hata ?? ''}`).join(', ')}`
      expect((await events()).filter(event => event.type === 'resign' || event.type === 'timeout'), label).toHaveLength(1)
      expect(saved, label).toMatchObject({ status: 'finished', revision: 2, ...(saved.endReason === 'timeout' ? { winner: 'B' } : { winner: 'A', endReason: 'resign' }) })
      if (ms <= 0) expect(saved.endReason, label).toBe('timeout')
      if (ms === 60_000) expect(saved.endReason, label).toBe('resign')
      expect(await db.app.$count(playerSlots, eq(playerSlots.matchId, id)), label).toBe(0)
      await expectReplayable()
    }
  })

  test('iki taraf da yokken geciken maç yeni eşleşme öncesinde uzlaşır', async () => {
    await settleOverdue(db.app, vera.userId)
    expect((await row()).status).toBe('active')
    await expireIn(-1)
    await Promise.all([settleOverdue(db.app, vera.userId), settleOverdue(db.app, ali.userId), settleOverdue(db.app, vera.userId)])
    expect(await row()).toMatchObject({ status: 'finished', winner: 'B', endReason: 'timeout', revision: 2 })
    load(5, 2)
    await transact(db.app, tx => startMatch(tx, { A: vera.userId, B: ali.userId }))
  })
})

test('komut sınırı aşılınca maç değişmez', async () => {
  for (let i = 0; i < 6; i++) await Promise.all(Array.from({ length: 20 }, () => vera.post(id, command('roll', 0))))
  expect(await vera.post(id, command('resign', 1))).toMatchObject({ status: 429, body: { hata: 'cokIstek' } })
  expect((await row()).revision).toBe(1)
})

test.each([11, 12])('tohum %i: çift tıklama, ikinci sekme ve araya giren rakiple tam el, olaylardan aynen kurulur', async seed => {
  const random = seeded(seed)
  dice.next = () => random.dice()[0]
  const open = { ...services, limiter: { ...services.limiter, take: async () => {} } }
  const seats: Record<Color, Player> = { A: ali, B: vera }
  let match = (await ali.get(id)).body.match
  while (!match.ending) {
    const { state, revision } = match
    if (state.phase !== 'roll' && state.phase !== 'move') throw new Error('Beklenmeyen aşama')
    const { player } = state
    const make = () => state.phase === 'roll' ? command('roll', revision) : submit(steps, revision)
    const steps = state.phase === 'move' ? random.pick(legalTurns(state.board, player, state.dice)) : []
    const own = make()
    const rival = seats[player === 'A' ? 'B' : 'A']
    const thrown = dice.count
    const replies = await Promise.all([seats[player].post(id, own, open), seats[player].post(id, own, open), seats[player].post(id, make(), open), rival.post(id, make(), open)])
    const label = `tohum ${seed} · sürüm ${revision} · ${own.type} · ${replies.map(reply => reply.status).join(' ')}`
    const applied = replies.slice(0, 3).filter(reply => reply.status === 200)
    expect(applied.length, label).toBeGreaterThan(0)
    expect(replies[3]!.status, label).toBe(409)
    expect(dice.count - thrown, label).toBe(state.phase === 'roll' ? 2 : 0)
    for (const { body } of applied) expect({ ...body.match, remainingMs: 0 }, label).toEqual({ ...applied[0]!.body.match, remainingMs: 0 })
    match = applied[0]!.body.match
    expect(match.revision, label).toBe(revision + 1)
  }
  expect(match).toMatchObject({ state: { phase: 'over' }, ending: { reason: 'board' }, remainingMs: null })
  expect((await events()).map(event => event.revision)).toEqual(Array.from({ length: match.revision }, (_, i) => i + 1))
  expect((await vera.get(id)).body.match).toEqual({ ...(await ali.get(id)).body.match, seat: 'B' })
  await expectReplayable()
})
