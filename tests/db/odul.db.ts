import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { legalTurns, type Color, type GameState } from '@/game'
import type { Profile } from '@/friends'
import type { MatchEvent, MatchNews, MatchView, Treat } from '@/play/match-view'
import { addGains, gainsOf, MIN_EVENTS, noScores, totalPoints, winRates, type Scores } from '@/play/rewards'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { matches, matchScores, matchTreats, ownedItems, profiles, wallets } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { getPlayer } from '@/server/friends/api'
import { serve } from '@/server/http'
import type { Change } from '@/server/live/notify'
import { getHistory, getMatch } from '@/server/match/api'
import { createMatch, lockMatch, recordEvents } from '@/server/match/store'
import { postItem, postTreat, putLook } from '@/server/shop/api'
import { readRanking, readWallet } from '@/server/shop/store'
import { itemPrices, plainSets, treatPrices, type Look, type Sets } from '@/shop'
import { seeded } from '../game/yardimci'
import { rejection, testDatabase } from './ortam'

const db = testDatabase()
const baseUrl = 'https://sedef.example'
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
let services: Services
let heard: Change[]
let count = 0

type Body = Partial<MatchNews & Profile & { hata: string; gold: number; look: Look & Sets; treats: Treat[] }>
type Handler = (services: Services, request: Request, id: string) => Promise<Response>

/** Gerçek oturum çerezi taşıyan oyuncu. İstekler rota işleyicilerinden geçer. */
async function signUp() {
  const email = `odul${++count}@example.test`
  const otp = await services.auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  const { headers, response } = await services.auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  const userId = response.user.id
  const name = 'Zengin ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join('')
  await writeProfile(db.app, userId, { ad: name, avatar: 'tilki', dil: 'tr' })
  const cookie = headers.getSetCookie().map(line => line.split(';')[0]).join('; ')
  const call = async (handler: Handler, body?: object, { id = '', query = '', origin = baseUrl, method = body ? 'POST' : 'GET' } = {}): Promise<{ status: number; body: Body }> => {
    const request = new Request(`${baseUrl}/api/deneme${query}`, { method, headers: { cookie, origin, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })
    const result = await serve(() => handler(services, request, id))
    return { status: result.status, body: await result.json() as Body }
  }
  return { userId, name, call, give: (gold: number, points = 0) => db.app.insert(wallets).values({ userId, gold, points }).onConflictDoUpdate({ target: wallets.userId, set: { gold, points } }) }
}
type Person = Awaited<ReturnType<typeof signUp>>

let ali: Person, vera: Person, id: string
beforeEach(async () => {
  heard = []
  services = {
    database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest: createDigest(secret),
    mailer: null, provider: null, notify: change => { heard.push(change) }, push: null, later: () => {}, baseUrl,
  };
  [ali, vera] = [await signUp(), await signUp()]
  id = await transact(db.app, tx => createMatch(tx, { A: ali.userId, B: vera.userId }))
})

const record = (choose: (state: GameState) => MatchEvent) => transact(db.app, async tx => {
  const match = (await lockMatch(tx, id))!
  const event = choose(match.state)
  const saved = await recordEvents(tx, match, [event], new Date())
  return { before: match.state, event, saved }
})
const random = seeded(8)
const natural = (state: GameState): MatchEvent => {
  if (state.phase === 'opening') return { type: 'opening', dice: { A: 6, B: 1 } }
  if (state.phase === 'roll') return { type: 'roll', player: state.player, dice: random.dice() }
  if (state.phase === 'move') return { type: 'turn', player: state.player, steps: random.pick(legalTurns(state.board, state.player, state.dice)) }
  throw new Error('Maç bitti')
}
/** Verilen sürüme kadar oynar, sonra A teslim olur. */
async function playThenResign(revision: number) {
  for (let done = 0; done < revision; done++) await record(natural)
  return record(() => ({ type: 'resign', player: 'A', kind: 'normal' }))
}
const goldOf = async ({ userId }: Person) => (await readWallet(db.app, userId)).gold
const view = async (person: Person): Promise<MatchView> => (await person.call(getMatch, undefined, { id })).body.match!

describe('maç kazancı', () => {
  test('olaylarla birlikte yürür, tam elin sonunda iki cüzdana bir kez eklenir', async () => {
    await ali.give(7, 100)
    let expected: Scores = noScores
    let ending = null
    while (!ending) {
      const { before, event, saved } = await record(natural)
      expected = addGains(expected, gainsOf(before, event, saved.state, saved.revision));
      ({ ending } = saved)
    }
    const seen = await view(ali)
    expect(seen.scores).toEqual(expected)
    expect(expected[ending.winner].gold).toBe(winRates[ending.kind].gold)

    const [mine, theirs] = [await readWallet(db.app, ali.userId), await readWallet(db.app, vera.userId)]
    expect(mine).toMatchObject({ points: 100 + expected.A.points, gold: 7 + expected.A.gold })
    expect(theirs).toMatchObject(expected.B)
    expect(Math.max(mine.borneOff, theirs.borneOff)).toBe(15)
    // Kapanmış maça yeni olay yazılamadığı için ödül de yinelenmez.
    await expect(record(() => ({ type: 'resign', player: 'A', kind: 'normal' }))).rejects.toThrow()
    expect(await readWallet(db.app, ali.userId)).toEqual(mine)

    const { body } = await ali.call(getHistory)
    expect((body as unknown as { matches: object[] }).matches[0]).toMatchObject({ earned: expected.A, rival: { name: vera.name, frame: null, effect: null } })
  })

  test('çok kısa maç cüzdana hiçbir şey yazmaz, geçmişte ödülsüz görünür', async () => {
    const { saved } = await playThenResign(MIN_EVENTS - 1)
    expect(saved).toMatchObject({ revision: MIN_EVENTS, ending: { winner: 'B' } })
    expect(await db.app.$count(wallets, eq(wallets.userId, vera.userId))).toBe(0)
    const { body } = await vera.call(getHistory)
    expect((body as unknown as { matches: object[] }).matches[0]).toMatchObject({ won: true, earned: null })
  })

  test('yeterince süren maçta teslim rakibe altın kazandırır, teslim olana altın gelmez', async () => {
    await playThenResign(MIN_EVENTS)
    expect([await goldOf(vera), await goldOf(ali)]).toEqual([winRates.normal.gold, 0])
  })

  test('masadaki genel puan maç bitince cüzdandaki puana eşittir, kısa maçın kazancı sayılmaz', async () => {
    await ali.give(0, 100)
    for (let done = 0; done < MIN_EVENTS; done++) await record(natural)
    const running = await view(ali)
    expect([running.base, (await view(vera)).base]).toEqual([{ A: 100, B: 0 }, { A: 100, B: 0 }])
    await record(() => ({ type: 'resign', player: 'A', kind: 'normal' }))
    const { base, scores, revision } = await view(vera)
    expect(base).toEqual(running.base)
    const wallet = async ({ userId }: Person) => (await readWallet(db.app, userId)).points
    expect(totalPoints(base, scores, revision, true)).toEqual({ A: await wallet(ali), B: await wallet(vera) })
    expect(scores.B.points).toBeGreaterThanOrEqual(winRates.normal.points)

    id = await transact(db.app, tx => createMatch(tx, { A: vera.userId, B: ali.userId }))
    await playThenResign(MIN_EVENTS - 1)
    const short = await view(ali)
    expect(totalPoints(short.base, short.scores, short.revision, true)).toEqual({ A: await wallet(vera), B: await wallet(ali) })
  })

  test('yarıda kalan bitiş ne maça ne cüzdana iz bırakır', async () => {
    for (let done = 0; done < MIN_EVENTS; done++) await record(natural)
    const before = await db.app.select().from(matchScores).where(eq(matchScores.matchId, id)).orderBy(matchScores.seat)
    await expect(transact(db.app, async tx => {
      await recordEvents(tx, (await lockMatch(tx, id))!, [{ type: 'resign', player: 'A', kind: 'normal' }], new Date())
      throw new Error('commit öncesi çöktü')
    })).rejects.toThrow('commit öncesi çöktü')
    expect(await db.app.select().from(matchScores).where(eq(matchScores.matchId, id)).orderBy(matchScores.seat)).toEqual(before)
    expect(await goldOf(vera)).toBe(0)
  })
})

describe('dükkân', () => {
  const look = async ({ userId }: Person) => (await db.app.select({ avatar: profiles.avatarId, frame: profiles.frameId, effect: profiles.effectId, checkers: profiles.checkersId, dice: profiles.diceId, board: profiles.boardId }).from(profiles).where(eq(profiles.userId, userId)))[0]

  test('alınan ürün altını düşer, takılır ve ikinci istekte yeniden ödenmez', async () => {
    await ali.give(1000)
    const first = await ali.call(postItem, { urun: 'ejder' })
    expect(first).toEqual({ status: 200, body: { look: { avatar: 'ejder', frame: null, effect: null, ...plainSets }, gold: 1000 - itemPrices.ejder } })
    expect((await ali.call(postItem, { urun: 'ejder' })).body.gold).toBe(1000 - itemPrices.ejder)
    await ali.call(postItem, { urun: 'cerceve-neon' })
    expect(await look(ali)).toEqual({ avatar: 'ejder', frame: 'cerceve-neon', effect: null, ...plainSets })
    expect((await view(vera)).players.A).toEqual({ name: ali.name, avatar: 'ejder', frame: 'cerceve-neon', effect: null, ...plainSets })
  })

  test('pul takımı, zar ve tahta maçta rakibe de görünür, geçmişte ve sıralamada taşınmaz', async () => {
    await ali.give(1200, 10)
    await ali.call(postItem, { urun: 'pul-lale' })
    await ali.call(postItem, { urun: 'zar-neon' })
    expect((await ali.call(postItem, { urun: 'tahta-gul' })).body.look).toMatchObject({ checkers: 'pul-lale', dice: 'zar-neon', board: 'tahta-gul' })
    const { players } = await view(vera)
    expect([players.A, players.B]).toMatchObject([{ checkers: 'pul-lale', dice: 'zar-neon', board: 'tahta-gul' }, plainSets])
    await playThenResign(2)
    const { body } = await vera.call(getHistory)
    expect((body as unknown as { matches: { rival: object }[] }).matches[0]!.rival).toEqual({ name: ali.name, avatar: 'tilki', frame: null, effect: null })
  })

  test('altın yetmezse ne ürün ne bakiye değişir', async () => {
    await ali.give(itemPrices.ejder - 1)
    expect(await ali.call(postItem, { urun: 'ejder' })).toMatchObject({ status: 409, body: { hata: 'altinYetmez' } })
    expect((await vera.call(postItem, { urun: 'isim-mavi' })).body.hata).toBe('altinYetmez')
    expect(await db.app.$count(ownedItems, eq(ownedItems.userId, ali.userId))).toBe(0)
    expect([await goldOf(ali), await look(ali)]).toEqual([itemPrices.ejder - 1, { avatar: 'tilki', frame: null, effect: null, ...plainSets }])
  })

  test('eşzamanlı aynı alış bir kez, farklı alışlar altın yettiğince ödenir', async () => {
    await ali.give(250)
    const same = await Promise.all(Array.from({ length: 4 }, () => ali.call(postItem, { urun: 'cerceve-pirinc' })))
    expect(same.map(({ status }) => status)).toEqual([200, 200, 200, 200])
    expect(await goldOf(ali)).toBe(150)
    const different = await Promise.all(['isim-mavi', 'isim-pembe', 'isim-yesil'].map(urun => ali.call(postItem, { urun })))
    expect(different.map(({ status }) => status).sort()).toEqual([200, 409, 409])
    expect(await goldOf(ali)).toBe(0)
  })

  test('alınmamış ürün takılamaz, alınan çıkarılıp yeniden takılır', async () => {
    await ali.give(500)
    await ali.call(postItem, { urun: 'isim-mavi' })
    await ali.call(postItem, { urun: 'pul-gul' })
    const wear = (yer: string, urun: string) => ali.call(putLook, { yer, urun }, { method: 'PUT' })
    // Bir yeri boşaltmak öbürlerine dokunmaz.
    expect((await wear('effect', '')).body.look).toEqual({ avatar: 'tilki', frame: null, effect: null, checkers: 'pul-gul', dice: null, board: null })
    expect((await wear('effect', 'isim-mavi')).body.look?.effect).toBe('isim-mavi')
    expect((await wear('checkers', '')).body.look).toMatchObject({ effect: 'isim-mavi', checkers: null })
    expect(await wear('frame', 'cerceve-buz')).toMatchObject({ status: 403, body: { hata: 'urunSeninDegil' } })
    expect(await wear('dice', 'zar-buz')).toMatchObject({ status: 403, body: { hata: 'urunSeninDegil' } })
    expect(await wear('board', 'tahta-gul')).toMatchObject({ status: 403, body: { hata: 'urunSeninDegil' } })
    for (const [yer, urun] of [['frame', 'isim-mavi'], ['avatar', 'ejder'], ['checkers', 'cay'], ['constructor', '']] as const) expect((await wear(yer, urun)).status).toBe(400)
    await expect(writeProfile(db.app, ali.userId, { ad: ali.name, avatar: 'ejder', dil: 'tr' })).rejects.toMatchObject({ key: 'urunSeninDegil' })
    // Sunucu denetimi atlansa da kısıt tutar.
    expect(await rejection(db.app.update(profiles).set({ frameId: 'cerceve-buz' }).where(eq(profiles.userId, ali.userId)))).toBe('23503 profiles_frame_fkey')
    expect(await rejection(db.app.update(profiles).set({ frameId: 'isim-mavi' as 'cerceve-buz' }).where(eq(profiles.userId, ali.userId)))).toBe('23514 profiles_frame_id_check')
    expect(await rejection(db.app.update(profiles).set({ checkersId: 'pul-neon' }).where(eq(profiles.userId, ali.userId)))).toBe('23503 profiles_checkers_fkey')
    expect(await rejection(db.app.update(profiles).set({ diceId: 'zar-buz' }).where(eq(profiles.userId, ali.userId)))).toBe('23503 profiles_dice_fkey')
    expect(await rejection(db.app.update(profiles).set({ boardId: 'tahta-gul' }).where(eq(profiles.userId, ali.userId)))).toBe('23503 profiles_board_fkey')
  })

  test('bilinmeyen ürün, istemci fiyatı ve yabancı kök reddedilir', async () => {
    await ali.give(1000)
    expect((await ali.call(postItem, { urun: 'tilki' })).status).toBe(400)
    expect((await ali.call(postItem, { urun: 'ejder', fiyat: '1' })).status).toBe(400)
    expect((await ali.call(postItem, { urun: 'ejder' }, { origin: 'https://baska.example' })).status).toBe(403)
    expect(await goldOf(ali)).toBe(1000)
    expect(await rejection(db.app.update(wallets).set({ gold: -1 }).where(eq(wallets.userId, ali.userId)))).toBe('23514 wallets_gold_check')
  })
})

describe('masaya ikram', () => {
  const order = (person: Person, item: string, { commandId = randomUUID() as string, to = 'me' } = {}) => person.call(postTreat, { commandId, item, to }, { id })
  const table = async () => (await view(vera)).treats.map(({ seat, slot, item, gift, no }) => `${no} ${seat}${slot} ${item}${gift ? ' hediye' : ''}`)

  test('altın düşer, iki oyuncu da görür, maç sürümü değişmez', async () => {
    await ali.give(100)
    const before = await view(vera)
    const served = await order(ali, 'cay')
    expect(served.body).toEqual({ treats: [{ seat: 'A', slot: 0, item: 'cay', gift: false, no: 1 }], gold: 100 - treatPrices.cay })
    expect(heard).toEqual([{ type: 'treat', id }])
    const news = (await vera.call(getMatch, undefined, { id, query: `?after=${before.revision}&ikram=0` })).body
    expect(news).toMatchObject({ revision: before.revision, treats: served.body.treats! })
    expect(news.match).toBeUndefined()
    expect((await vera.call(getMatch, undefined, { id, query: `?after=${before.revision}&ikram=1` })).body.treats).toBeUndefined()
    expect((await view(vera)).treats).toEqual(served.body.treats)
  })

  test('aynı istek yinelenince ikinci kez ödenmez', async () => {
    await ali.give(100)
    const commandId = randomUUID()
    await Promise.all(Array.from({ length: 4 }, () => order(ali, 'baklava', { commandId })))
    expect([await goldOf(ali), await db.app.$count(matchTreats, eq(matchTreats.matchId, id))]).toEqual([100 - treatPrices.baklava, 1])
  })

  test('yerler dolunca yeni ikram en eskisinin yerine gelir, nargile yer tutmaz', async () => {
    await ali.give(500)
    for (const item of ['cay', 'nargile-elma', 'simit', 'kahve']) await order(ali, item)
    expect(await table()).toEqual(['1 A0 cay', '2 A3 nargile-elma', '3 A1 simit', '4 A2 kahve'])
    await order(ali, 'ayran')
    await order(ali, 'nargile-gul')
    expect(await table()).toEqual(['3 A1 simit', '4 A2 kahve', '5 A0 ayran', '6 A3 nargile-gul'])
    // Ekran kaldırılan ikramı değil sipariş sayısını karşılaştırır: sayı değişmediyse yanıt boştur.
    const { revision } = await view(vera)
    const news = async (seen: number) => (await vera.call(getMatch, undefined, { id, query: `?after=${revision}&ikram=${seen}` })).body.treats
    expect([(await news(4))?.length, await news(6)]).toEqual([4, undefined])
  })

  test('rakibe gönderilen ikram onun önüne konur, altını gönderen öder', async () => {
    await ali.give(500)
    await vera.give(100)
    for (const item of ['cay', 'simit', 'kahve']) await order(vera, item)
    const left = await goldOf(vera)
    expect((await order(ali, 'lokum', { to: 'rival' })).body.gold).toBe(500 - treatPrices.lokum)
    expect((await order(ali, 'nargile-nane', { to: 'rival' })).body.gold).toBe(500 - treatPrices.lokum - treatPrices['nargile-nane'])
    expect(await table()).toEqual(['2 B1 simit', '3 B2 kahve', '4 B0 lokum hediye', '5 B3 nargile-nane hediye'])
    expect(await goldOf(vera)).toBe(left)
    await order(ali, 'cay')
    expect(await table()).toContain('6 A0 cay')
  })

  test('aynı anda gelen siparişler ayrı sıra alır, hiçbiri kaybolmaz', async () => {
    await ali.give(200)
    await vera.give(200)
    const all = await Promise.all([ali, vera, ali, vera, ali].map((person, index) => order(person, 'cay', { to: index % 2 ? 'rival' : 'me' })))
    expect(all.map(({ status }) => status)).toEqual(Array(5).fill(200))
    const { treats } = await view(ali)
    expect(treats.map(({ seat, slot, no }) => `${seat}${slot}${no}`)).toEqual(['A23', 'A04', 'A15'])
    expect([await goldOf(ali), await goldOf(vera)]).toEqual([200 - 3 * treatPrices.cay, 200 - 2 * treatPrices.cay])
  })

  test('altınsız, yabancı, bitmiş ve bilinmeyen isteklerde masa değişmez', async () => {
    expect((await order(vera, 'cay')).body.hata).toBe('altinYetmez')
    const deniz = await signUp()
    await deniz.give(100)
    expect(await order(deniz, 'cay')).toMatchObject({ status: 404, body: { hata: 'macYok' } })
    expect((await order(deniz, 'ejder')).status).toBe(400)
    expect((await order(deniz, 'cay', { to: 'herkes' })).status).toBe(400)
    await ali.give(100)
    await record(natural)
    await record(() => ({ type: 'resign', player: 'B', kind: 'normal' }))
    expect(await order(ali, 'cay')).toMatchObject({ status: 409, body: { hata: 'macBitti' } })
    expect([await goldOf(ali), await goldOf(deniz), await db.app.$count(matchTreats, eq(matchTreats.matchId, id))]).toEqual([100, 100, 0])
  })

  test('nargile yalnız kendi yerine konur, beşinci yer yoktur', async () => {
    const put = (slot: number, itemId: 'cay' | 'nargile-elma', commandId: string = randomUUID()) => db.app.insert(matchTreats).values({ matchId: id, seat: 'A', slot, itemId, price: 10, commandId })
    const commandId = randomUUID()
    await put(0, 'cay', commandId)
    expect(await rejection(put(1, 'cay', commandId))).toBe('23505 match_treats_command_key')
    expect(await rejection(put(3, 'cay'))).toBe('23514 match_treats_hookah_check')
    expect(await rejection(put(0, 'nargile-elma'))).toBe('23514 match_treats_hookah_check')
    expect(await rejection(put(4, 'cay'))).toBe('23514 match_treats_slot_check')
    await put(3, 'nargile-elma')
  })
})

test('karne herkese aynı gelir, son beş maçı yeniden eskiye taşır ve kimlik sızdırmaz', async () => {
  const read = async (person: Person, { name }: Person) => (await person.call(getPlayer, undefined, { query: `?ad=${encodeURIComponent(name)}` })).body
  const look = { avatar: 'tilki', frame: null, effect: null }
  await db.app.update(wallets).set({ points: 0 })
  await vera.give(250, 80)
  expect(await read(ali, ali)).toEqual({ player: { name: ali.name, ...look }, standing: { rank: null, points: 0, played: 0, won: 0, recent: [] }, bond: null })
  expect(await read(ali, vera)).toEqual({ player: { name: vera.name, ...look }, standing: { rank: 1, points: 80, played: 0, won: 0, recent: [] }, bond: 'none' })

  // Altı kısa maç biter, kazananı sırayla yazılır. En eskisi son beşin dışında kalır.
  const losers: Color[] = ['A', 'B', 'B', 'A', 'B', 'B']
  await record(natural)
  for (const [index, player] of losers.entries()) {
    await record(() => ({ type: 'resign', player, kind: 'normal' }))
    await db.app.update(matches).set({ finishedAt: new Date(Date.UTC(2026, 0, 1 + index)) }).where(eq(matches.id, id))
    id = await transact(db.app, tx => createMatch(tx, { A: ali.userId, B: vera.userId }))
    await record(natural)
  }
  const won = losers.map(loser => loser === 'B')
  // Süren maç sayılmaz. Hiç karşılaşmadığı oyuncu da aynı karneyi görür.
  const stranger = await signUp()
  for (const person of [ali, stranger]) {
    expect((await read(person, vera)).standing).toEqual({ rank: 1, points: 80, played: 6, won: 2, recent: won.map(value => !value).toReversed().slice(0, 5) })
  }
  for (const person of [vera, stranger]) {
    const shown = await read(person, ali)
    expect(shown.standing).toEqual({ rank: null, points: 0, played: 6, won: 4, recent: won.toReversed().slice(0, 5) })
    expect(Object.keys(shown).sort()).toEqual(['bond', 'player', 'standing'])
    expect(JSON.stringify(shown)).not.toContain(ali.userId)
  }
  for (const query of ['', '?ad=', '?ad=Kimse%20Yok', `?ad=${ali.userId}`]) {
    expect(await vera.call(getPlayer, undefined, { query })).toEqual({ status: 404, body: { hata: 'oyuncuYok' } })
  }
})

test('sıralama puana göredir, puanı olmayanı göstermez ve kimlik taşımaz', async () => {
  await db.app.update(wallets).set({ points: 0 })
  await ali.give(0, 50)
  await vera.give(900, 80)
  const deniz = await signUp()
  await deniz.give(0, 50)
  const idle = await signUp()
  const { top, own } = await readRanking(db.app, vera.userId)
  expect(top.map(({ name, rank, points, own: mine }) => [name, rank, points, mine]).slice(0, 1)).toEqual([[vera.name, 1, 80, true]])
  expect(top.slice(1).map(({ rank }) => rank)).toEqual([2, 2])
  expect([own, (await readRanking(db.app, idle.userId)).own]).toEqual([null, null])
  expect(JSON.stringify(top)).not.toContain(vera.userId)
  expect(Object.keys(top[0]!).sort()).toEqual(['avatar', 'effect', 'frame', 'name', 'own', 'points', 'rank'])

  for (let index = 0; index < 20; index++) await (await signUp()).give(0, 500 + index)
  const seen = await readRanking(db.app, ali.userId)
  expect(seen.top).toHaveLength(20)
  expect(seen.own).toMatchObject({ name: ali.name, rank: 22, points: 50, own: true })
  expect(await db.app.$count(matches)).toBeGreaterThan(0)
})
