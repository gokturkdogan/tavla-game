import { randomUUID } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { applyAction, legalTurns, type GameState } from '@/game'
import { matchPolicy } from '@/match-policy'
import type { MatchNews } from '@/play/match-view'
import { MAX_FRAMES, receive, settle, startPlayback } from '@/play/playback'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { matches } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { serve } from '@/server/http'
import { createAbly, type Provider } from '@/server/live/ably'
import { postGrant } from '@/server/live/api'
import { createNotify, silent, type Change } from '@/server/live/notify'
import { getMatch, postCommand, postRematch } from '@/server/match/api'
import { joinQueue, leaveWait } from '@/server/lobby/queue'
import { joinRoom, openRoom } from '@/server/lobby/rooms'
import { startMatch } from '@/server/match/run'
import { testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
const digest = createDigest(secret)
const never = '00000000-0000-4000-8000-000000000000'
let count = 0

type Handler = (services: Services, request: Request, id: string) => Promise<Response>
type Player = Awaited<ReturnType<typeof signUp>>
type Told = { change: Change; stored: number | null }

let services: Services
/** Bildirim çağrıldığı anda başka bir bağlantının gördüğü sürüm. Commit'ten önce çağrılsaydı eski sürüm görünürdü. */
let told: Promise<Told>[] = []
const listen = (change: Change) => {
  told.push((async () => {
    const [row] = change.type === 'match' ? await db.app.select({ revision: matches.revision }).from(matches).where(eq(matches.id, change.id)) : []
    return { change, stored: row?.revision ?? null }
  })())
}
const heard = async () => (await Promise.all(told.splice(0))).map(({ change }) => change)

async function signUp() {
  const email = `canli${++count}@example.test`
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  await writeProfile(db.app, response.user.id, { ad: 'Canli ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join('x'), avatar: 'tilki', dil: 'tr' })
  const cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  const call = async (handler: Handler, id: string, { body, query = '', own = services, origin = baseUrl }: { body?: object; query?: string; own?: Services; origin?: string } = {}) => {
    const request = new Request(`${baseUrl}/api/x${query}`, {
      method: body ? 'POST' : 'GET', headers: { cookie, origin, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }),
    })
    const response = await serve(() => handler(own, request, id))
    const text = await response.text()
    return { status: response.status, cache: response.headers.get('cache-control'), text, body: JSON.parse(text) as MatchNews & { hata?: string; grant?: { token: string; channel: string } | null } }
  }
  return {
    userId: response.user.id, email,
    news: (id: string, after?: number | string) => call(getMatch, id, { query: after === undefined ? '' : `?after=${after}` }),
    send: (id: string, body: object, own?: Services) => call(postCommand, id, { body: { commandId: randomUUID(), ...body }, ...(own && { own }) }),
    vote: (id: string, accept: boolean) => call(postRematch, id, { body: { accept } }),
    grant: (body: object, own: Services = services, origin = baseUrl) => call(postGrant, '', { body, own, origin }),
  }
}

let ali: Player, vera: Player, id: string
beforeEach(async () => {
  services = { database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest, mailer: null, provider: null, notify: listen, push: null, later: () => {}, baseUrl };
  [ali, vera] = [await signUp(), await signUp()]
  id = (await transact(db.app, tx => startMatch(tx, { A: ali.userId, B: vera.userId }))).id
  told = []
})

const read = async () => (await db.app.select().from(matches).where(eq(matches.id, id)))[0]!
/** Sıradaki oyuncunun bir sonraki yasal kararı. */
async function advance(own?: Services) {
  const { revision } = await read()
  const { state } = (await ali.news(id)).body.match!
  if (state.phase !== 'roll' && state.phase !== 'move') throw new Error('Maç bitmiş')
  const body = state.phase === 'roll' ? { type: 'roll' } : { type: 'submitTurn', steps: legalTurns(state.board, state.player, state.dice)[0] }
  return (state.player === 'A' ? ali : vera).send(id, { ...body, expectedRevision: revision }, own)
}
const expire = () => db.app.execute(sql`update matches set deadline_at = clock_timestamp() - interval '1 second' where id = ${id}`)

describe('sürüm sorgusu', () => {
  test('değişiklik yoksa tahtasız küçük yanıt döner', async () => {
    const { revision } = await read()
    const { status, body, text, cache } = await ali.news(id, revision)
    expect(status).toBe(200)
    expect(Object.keys(body).sort()).toEqual(['remainingMs', 'revision'])
    expect(body.revision).toBe(revision)
    expect(body.remainingMs).toBeGreaterThan(0)
    expect(body.remainingMs).toBeLessThanOrEqual(matchPolicy.turnSeconds * 1000)
    expect(text.length).toBeLessThan(60)
    expect(cache).toContain('no-store')
  })

  test('değişiklik yoksa oturum ve sürüm dışında veritabanına gitmez', async () => {
    const { revision } = await read()
    const statements = vi.spyOn((db.app as unknown as { $client: { query: (...args: unknown[]) => unknown } }).$client, 'query')
    await ali.news(id, revision)
    expect(statements.mock.calls.length).toBeGreaterThan(0)
    expect(statements.mock.calls.length).toBeLessThanOrEqual(3)
    statements.mockRestore()
  })

  test('geride kalan ekran aradaki olayları alır ve aynı tahtayı kendi kurar', async () => {
    const before = (await vera.news(id)).body.match!
    for (let i = 0; i < 3; i++) expect((await advance()).status).toBe(200)
    const { body } = await vera.news(id, before.revision)
    expect(body.revision).toBe(body.match!.revision)
    expect(body.events).toHaveLength(body.revision - before.revision)
    let state: GameState = before.state
    for (const event of body.events!) {
      if ('kind' in event) throw new Error('beklenmeyen bitiş')
      const result = applyAction(state, event)
      if (!result.ok) throw new Error('olay uygulanamadı')
      state = result.state
    }
    expect(state).toEqual(body.match!.state)
    let playback = receive(settle(startPlayback(before)), body.match!, body.events)
    expect(playback.next.length).toBeGreaterThan(0)
    while (playback.moving) playback = settle(playback)
    expect(playback.shown).toMatchObject(body.match!)
  })

  test('çok geride, ileride veya bozuk sürümde yalnız son durum gelir', async () => {
    const { revision } = await read()
    for (let i = 0; i <= MAX_FRAMES; i++) await advance()
    for (const after of [revision, revision + 500, -1, 'x', '']) {
      const { status, body } = await ali.news(id, after)
      expect(status, String(after)).toBe(200)
      expect(body.match!.revision).toBe((await read()).revision)
      expect(body.events, String(after)).toBeUndefined()
    }
  })

  test('katılımcı olmayan hiçbir biçimde sürüm öğrenemez', async () => {
    const stranger = await signUp()
    const { revision } = await read()
    for (const after of [undefined, revision, 0]) expect((await stranger.news(id, after)).status).toBe(404)
    expect((await ali.news(never, 0)).status).toBe(404)
    expect((await ali.news("x' or 1=1", 0)).status).toBe(404)
  })

  test('süresi geçmiş maçı yazmaz, sıfır süre söyler', async () => {
    await expire()
    const { revision } = await read()
    expect((await vera.news(id, revision)).body).toEqual({ revision, remainingMs: 0 })
    expect((await read()).status).toBe('active')
    expect(await heard()).toEqual([])
  })
})

describe('bildirim', () => {
  test('uygulanan komut commit edildikten sonra bir kez duyurulur', async () => {
    const { status, body } = await advance()
    expect(status).toBe(200)
    const all = await Promise.all(told.splice(0))
    expect(all).toHaveLength(1)
    expect(all[0]!.change).toEqual({ type: 'match', id, revision: body.match!.revision })
    expect(all[0]!.stored).toBe(body.match!.revision)
  })

  test('reddedilen, yinelenen ve erken komut duyurulmaz', async () => {
    const { revision, turn } = await read()
    const [player, rival] = turn === 'A' ? [ali, vera] : [vera, ali]
    const { state } = (await player.news(id)).body.match!
    if (state.phase !== 'move') throw new Error('açılış bekleniyordu')
    const commandId = randomUUID()
    const steps = legalTurns(state.board, state.player, state.dice)[0]
    expect((await rival.send(id, { type: 'submitTurn', steps, expectedRevision: revision })).status).toBe(409)
    expect((await player.send(id, { type: 'submitTurn', steps: [], expectedRevision: revision })).status).toBe(422)
    expect((await rival.send(id, { type: 'checkTimeout', expectedRevision: revision })).body.match!.ending).toBeNull()
    expect(await heard()).toEqual([])
    const results = await Promise.all([1, 2, 3].map(() => player.send(id, { type: 'submitTurn', steps, expectedRevision: revision, commandId })))
    expect(results.map(({ status }) => status)).toEqual([200, 200, 200])
    expect(await heard()).toEqual([{ type: 'match', id, revision: revision + 1 }])
  })

  test('süre aşımı rakibe duyurulur', async () => {
    await expire()
    const { revision } = await read()
    await vera.send(id, { type: 'checkTimeout', expectedRevision: revision })
    expect(await heard()).toEqual([{ type: 'match', id, revision: revision + 1 }])
  })

  test('sağlayıcı hata verse de asılı kalsa da hamle geçer ve bekletmez', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const kept: Promise<void>[] = []
    for (const publish of [() => Promise.reject(new Error('HTTP 503')), () => new Promise<void>(() => {})]) {
      const provider: Provider = { grant: () => '', publish }
      const { revision } = await read()
      const { status, body } = await advance({ ...services, provider, notify: createNotify(provider, digest, work => { kept.push(work) }) })
      expect(status).toBe(200)
      expect(body.match!.revision).toBe((await read()).revision)
      expect(body.match!.revision).toBeGreaterThan(revision)
    }
    expect(kept).toHaveLength(2)
    await expect(kept[0]).resolves.toBeUndefined()
    expect(quiet).toHaveBeenCalledTimes(1)
    quiet.mockRestore()
  })

  test('rövanşta yalnız yeni karar ve açılan maç duyurulur', async () => {
    const { revision, turn } = await read()
    await (turn === 'A' ? ali : vera).send(id, { type: 'resign', expectedRevision: revision })
    await heard()
    const news = { type: 'rematch', id }
    await ali.vote(id, true)
    expect(await heard()).toEqual([news])
    await ali.vote(id, true)
    expect(await heard()).toEqual([])
    await ali.vote(id, false)
    expect(await heard()).toEqual([news])
    await ali.vote(id, true)
    expect((await vera.vote(id, true)).body.rematch!.matchId).toMatch(/^[0-9a-f-]{36}$/)
    expect(await heard()).toEqual([news, news])
    await ali.vote(id, true)
    expect(await heard()).toEqual([])
  })

  test('eşleşme ve davet yalnız bekleyen oyuncuya duyurulur', async () => {
    const [first, second, host, guest] = [await signUp(), await signUp(), await signUp(), await signUp()]
    expect((await joinQueue(db.app, first.userId, listen)).kind).toBe('queue')
    expect(await heard()).toEqual([])
    expect((await joinQueue(db.app, second.userId, listen)).kind).toBe('match')
    expect(await heard()).toEqual([{ type: 'place', userId: first.userId }])
    const { code } = await openRoom(db.app, digest, host.userId, listen)
    expect(await heard()).toEqual([])
    expect((await joinRoom(db.app, digest, guest.userId, code!, listen)).kind).toBe('match')
    expect(await heard()).toEqual([{ type: 'place', userId: host.userId }])
    const last = await signUp()
    await joinQueue(db.app, last.userId, silent)
    await leaveWait(db.app, last.userId)
  })
})

describe('kanal izni', () => {
  const withProvider = () => ({ ...services, provider: createAbly('uygulama.anahtar:cok-gizli') })
  const capability = (token: string) => {
    const claims = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as Record<string, string>
    return JSON.parse(claims['x-ably-capability']!) as object
  }

  test('koltuğu olan oyuncu yalnız o maçı dinleyebilir', async () => {
    for (const player of [ali, vera]) {
      const { status, body, cache } = await player.grant({ type: 'match', id }, withProvider())
      expect(status).toBe(200)
      expect(cache).toContain('no-store')
      expect(body.grant!.channel).toBe(`mac:${id}`)
      expect(capability(body.grant!.token)).toEqual({ [`mac:${id}`]: ['subscribe'] })
    }
    expect((await ali.grant({ type: 'match', id: id.toUpperCase() }, withProvider())).body.grant!.channel).toBe(`mac:${id}`)
  })

  test('üye olmayan, var olmayan ve joker kanal reddedilir', async () => {
    const stranger = await signUp()
    expect((await stranger.grant({ type: 'match', id }, withProvider())).status).toBe(404)
    for (const other of [never, '*', `${id},*`, `${id}*`, '']) expect((await ali.grant({ type: 'match', id: other }, withProvider())).status, other).toBe(404)
    for (const body of [{}, { type: 'match' }, { type: 'place', id }, { type: 'place', userId: vera.userId }, { type: 'baska' }, { type: 'match', id, extra: 1 }]) {
      expect((await ali.grant(body, withProvider())).status, JSON.stringify(body)).toBe(400)
    }
  })

  test('yer kanalı kişiye özeldir, kimlik ve e-posta taşımaz', async () => {
    const [a, b] = [(await ali.grant({ type: 'place' }, withProvider())), (await vera.grant({ type: 'place' }, withProvider()))]
    expect(a.body.grant!.channel).not.toBe(b.body.grant!.channel)
    expect(Object.keys(capability(a.body.grant!.token))).toEqual([a.body.grant!.channel])
    const seen = a.text + Buffer.from(a.body.grant!.token.split('.')[1]!, 'base64url').toString()
    for (const value of [ali.userId, ali.email, 'cok-gizli']) expect(seen).not.toContain(value)
  })

  test('sağlayıcı yoksa izin yok, üyelik yine denetlenir', async () => {
    expect((await ali.grant({ type: 'match', id })).body).toEqual({ grant: null })
    expect((await (await signUp()).grant({ type: 'match', id })).status).toBe(404)
  })

  test('yabancı köken ve sık istek reddedilir', async () => {
    expect((await ali.grant({ type: 'place' }, withProvider(), 'https://baska.example')).status).toBe(403)
    const statuses = []
    for (let i = 0; i < 31; i++) statuses.push((await ali.grant({ type: 'place' }, withProvider())).status)
    expect(statuses.filter(status => status === 200)).toHaveLength(30)
    expect(statuses.at(-1)).toBe(429)
  })
})
