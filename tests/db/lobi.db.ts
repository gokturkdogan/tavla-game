import { and, eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { lobbyPolicy } from '@/lobby-policy'
import type { LobbyNews } from '@/friends'
import type { Place } from '@/play/match-view'
import { codeAlphabet, parseCode } from '@/room-code'
import { createAuth } from '@/server/account/auth'
import { createLimiter } from '@/server/account/limits'
import { writeProfile } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import { transact } from '@/server/db/client'
import { matches, matchPlayers, playerSlots, queueEntries, rematchVotes, rooms } from '@/server/db/schema'
import { createDigest } from '@/server/digest'
import { silent, type Change } from '@/server/live/notify'
import { readAlerts } from '@/server/friends/store'
import { serve } from '@/server/http'
import { deleteInvite, deletePlace, getLobby, postInvite, postJoin, postQueue, postRoom, putInvite } from '@/server/lobby/api'
import { readPlace } from '@/server/lobby/place'
import { joinQueue, leaveWait, refreshQueue } from '@/server/lobby/queue'
import { readRematch, voteRematch } from '@/server/lobby/rematch'
import { acceptInvite, declineInvite, invitePlayer, joinRoom, openRoom } from '@/server/lobby/rooms'
import { postRematch } from '@/server/match/api'
import { databaseNow, lockMatch, recordEvents } from '@/server/match/store'
import { addUser, testDatabase } from './ortam'

const db = testDatabase()
const secret = 'yalniz-test-icin-uzun-gizli-deger-123456'
const digest = createDigest(secret)
let count = 0

async function newPlayer(): Promise<string> {
  const id = await addUser(db.app)
  await writeProfile(db.app, id, { ad: 'Lobi ' + [...String(++count)].map(digit => 'abcdefghjk'[Number(digit)]).join('x'), avatar: 'tilki', dil: 'tr' })
  return id
}
const newPlayers = async (amount: number) => { const ids: string[] = []; while (ids.length < amount) ids.push(await newPlayer()); return ids }

const join = (id: string) => joinQueue(db.app, id)
const place = (id: string) => readPlace(db.app, id)
const kinds = (places: Place[]) => places.map(({ kind }) => kind).sort()
const refusal = (key: string, status: number) => expect.objectContaining({ key, status })
const seatsOf = async (matchId: string) => (await db.app.select().from(matchPlayers).where(eq(matchPlayers.matchId, matchId)).orderBy(matchPlayers.seat)).map(({ userId }) => userId)
const finish = (matchId: string) => transact(db.app, async tx => {
  const match = await lockMatch(tx, matchId)
  await recordEvents(tx, match!, [{ type: 'resign', player: 'A', kind: 'mars' }], await databaseNow(tx))
})
const expireWaits = async (userId: string) => {
  await db.app.update(queueEntries).set({ queuedAt: sql`now() - interval '2 minutes'`, expiresAt: sql`now() - interval '1 second'` }).where(and(eq(queueEntries.userId, userId), eq(queueEntries.status, 'active')))
  await db.app.update(rooms).set({ createdAt: sql`now() - interval '20 minutes'`, expiresAt: sql`now() - interval '1 second'` }).where(and(eq(rooms.ownerId, userId), eq(rooms.status, 'active')))
}

/** Herkes tek yerdedir: her aktif maçın iki yeri, her aktif bekleyişin tek yeri vardır, sahipsiz kayıt kalmaz. */
async function expectOnePlaceEach() {
  const [found] = (await db.app.execute<Record<string, number>>(sql`select
    (select count(*)::int from (select user_id from match_players where match_status = 'active' group by user_id having count(*) > 1) t) as cift_mac,
    (select count(*)::int from matches m where status = 'active' and (select count(*) from player_slots where match_id = m.id) <> 2) as eksik_yer,
    (select count(*)::int from queue_entries q where status = 'active' and not exists (select 1 from player_slots where queue_entry_id = q.id)) as sahipsiz_kuyruk,
    (select count(*)::int from rooms r where status = 'active' and not exists (select 1 from player_slots where room_id = r.id)) as sahipsiz_oda`)).rows
  expect(found).toEqual({ cift_mac: 0, eksik_yer: 0, sahipsiz_kuyruk: 0, sahipsiz_oda: 0 })
}

beforeEach(async () => {
  // Her test boş havuzla başlar, bekleyenler önceki testten kalmaz.
  await db.app.delete(playerSlots).where(sql`match_id is null`)
  await db.app.update(queueEntries).set({ status: 'closed' }).where(eq(queueEntries.status, 'active'))
  await db.app.update(rooms).set({ status: 'closed' }).where(eq(rooms.status, 'active'))
})

describe('hızlı eşleşme', () => {
  test.each([1, 2, 3])('%i. tur: 20 eşzamanlı oyuncu 10 ayrı maça oturur, kimse iki yerde veya beklemede kalmaz', async () => {
    const ids = await newPlayers(20)
    // Her oyuncu çift tıklar.
    await Promise.all([...ids, ...ids].map(join))
    const places = await Promise.all(ids.map(place))
    expect(kinds(places)).toEqual(Array(20).fill('match'))
    const matchIds = new Set(places.map(found => (found.kind === 'match' ? found.id : '')))
    expect(matchIds.size).toBe(10)
    for (const id of matchIds) expect(new Set(await seatsOf(id)).size).toBe(2)
    expect(await db.app.$count(queueEntries, eq(queueEntries.status, 'active'))).toBe(0)
    await expectOnePlaceEach()
  })

  test('boş kuyruğa aynı anda gelen iki kişi hiçbir zaman birlikte beklemez', async () => {
    for (let round = 0; round < 12; round++) {
      const [first, second] = await newPlayers(2) as [string, string]
      await Promise.all([join(first), join(second)])
      expect([(await place(first)).kind, (await place(second)).kind], `tur ${round}`).toEqual(['match', 'match'])
    }
  })

  test('en eski bekleyen seçilir, süresi geçmiş ve kişinin kendisi atlanır', async () => {
    const [gone, oldest, newer, player] = await newPlayers(4) as [string, string, string, string]
    const enqueue = async (id: string, seconds: number) => {
      const [entry] = await db.app.insert(queueEntries).values({ userId: id, queuedAt: sql`now() - ${seconds} * interval '1 second'`, expiresAt: sql`now() + interval '20 seconds'` }).returning()
      await db.app.insert(playerSlots).values({ userId: id, queueEntryId: entry!.id })
    }
    await enqueue(gone, 90)
    await enqueue(newer, 5)
    await enqueue(oldest, 25)
    await expireWaits(gone)
    const found = await join(player)
    expect(found.kind === 'match' && (await seatsOf(found.id)).sort()).toEqual([oldest, player].sort())
    expect(kinds([await place(newer), await place(gone)])).toEqual(['idle', 'queue'])
    // Kuyruktaki tek kişi kendisiyle eşleşmez, tekrar isteği yerini korur.
    const [before] = await db.app.select().from(queueEntries).where(and(eq(queueEntries.userId, newer), eq(queueEntries.status, 'active')))
    expect((await join(newer)).kind).toBe('queue')
    expect(await db.app.select().from(queueEntries).where(and(eq(queueEntries.userId, newer), eq(queueEntries.status, 'active')))).toEqual([before])
    await expectOnePlaceEach()
  })

  test('görünür bekleyiş uzar, süresi geçen dirilmez ve yeniden denenebilir', async () => {
    const [player, other] = await newPlayers(2) as [string, string]
    await join(player)
    await db.app.update(queueEntries).set({ expiresAt: sql`now() + interval '3 seconds'` }).where(eq(queueEntries.userId, player))
    const kept = await refreshQueue(db.app, player)
    expect(kept.kind === 'queue' && kept.remainingMs).toBeGreaterThan(lobbyPolicy.queueSeconds * 1000 - 2_000)
    await expireWaits(player)
    expect(await place(player)).toEqual({ kind: 'idle' })
    expect(await refreshQueue(db.app, player)).toEqual({ kind: 'idle' })
    expect((await join(other)).kind).toBe('queue')
    expect((await join(player)).kind).toBe('match')
    await expectOnePlaceEach()
  })

  test('iptal ile eşleşme yarışında tek sonuç çıkar, başlamış maç iptal görünmez', async () => {
    const outcomes = new Set<string>()
    // Kazanan taraf bir sonraki turda geç başlar. Yarış, makine ne kadar yavaş olursa olsun berabere noktasında kalır.
    let lag = 0
    let step = 1
    for (let round = 0; round < 24; round++) {
      const [waiting, incoming] = await newPlayers(2) as [string, string]
      await join(waiting)
      const after = (delay: number) => new Promise(resolve => setTimeout(resolve, Math.max(delay, 0)))
      const [left, joined] = await Promise.all([after(lag).then(() => leaveWait(db.app, waiting)), after(-lag).then(() => join(incoming))])
      const label = `tur ${round} · iptal ${left.kind} · arama ${joined.kind}`
      expect([await place(waiting), (await place(incoming)).kind], label).toEqual([left, joined.kind])
      expect([left.kind, joined.kind], label).toEqual(left.kind === 'match' ? ['match', 'match'] : ['idle', 'queue'])
      step = outcomes.has(left.kind) && outcomes.size === 1 ? Math.min(step * 2, 64) : 1
      lag += left.kind === 'idle' ? step : -step
      outcomes.add(left.kind)
      await leaveWait(db.app, incoming)
    }
    expect([...outcomes].sort()).toEqual(['idle', 'match'])
    await expectOnePlaceEach()
  })

  test('geciken eski maç yeni aramadan önce kapanır, süren maç korunur', async () => {
    const [player, rival] = await newPlayers(2) as [string, string]
    await join(rival)
    const first = await join(player)
    expect(await join(player)).toEqual(first)
    if (first.kind !== 'match') throw new Error('Maç açılmadı')
    await db.app.execute(sql`update matches set deadline_at = now() - interval '1 second' where id = ${first.id}`)
    expect((await join(player)).kind).toBe('queue')
    expect((await db.app.select().from(matches).where(eq(matches.id, first.id)))[0]).toMatchObject({ status: 'finished', endReason: 'timeout' })
    await expectOnePlaceEach()
  })
})

describe('özel oda', () => {
  const open = async (id: string) => (await openRoom(db.app, digest, id)).code!
  const enter = (id: string, code: string) => joinRoom(db.app, digest, id, code)

  test('kod okunur ve rastgeledir, yalnız özeti saklanır, yeni oda eskisini kapatır', async () => {
    const [owner, friend] = await newPlayers(2) as [string, string]
    const codes = [await open(owner), await open(owner)] as const
    for (const code of codes) expect([...code].every(letter => codeAlphabet.includes(letter)) && code.length === 8).toBe(true)
    expect(codes[0]).not.toBe(codes[1])
    const saved = await db.app.select().from(rooms).where(eq(rooms.ownerId, owner))
    expect(JSON.stringify(saved)).not.toContain(codes[1])
    expect(saved.map(room => room.status).sort()).toEqual(['active', 'closed'])
    const found = await place(owner)
    expect(found.kind === 'room' && found.remainingMs).toBeGreaterThan(9 * 60_000)
    // Ekran, elindeki kodun açık odaya ait olduğunu oda kimliğinden anlar.
    expect(found.kind === 'room' && found.id).toBe(saved.find(room => room.status === 'active')!.id)
    await expect(enter(friend, codes[0])).rejects.toEqual(refusal('davetBitti', 410))
    expect((await enter(friend, codes[1])).kind).toBe('match')
    await expectOnePlaceEach()
  })

  test('davet tek kullanımlıktır, giren oyuncunun tekrarı aynı maçı alır', async () => {
    const [owner, friend, third] = await newPlayers(3) as [string, string, string]
    const code = await open(owner)
    await expect(enter(owner, code)).rejects.toEqual(refusal('davetSenin', 409))
    const joined = await enter(friend, code)
    expect(await enter(friend, code)).toEqual(joined)
    expect(await place(owner)).toEqual(joined)
    await expect(enter(third, code)).rejects.toEqual(refusal('davetDolu', 409))
    if (joined.kind === 'match') await finish(joined.id)
    await expect(enter(friend, code)).rejects.toEqual(refusal('davetDolu', 409))
    expect(await place(third)).toEqual({ kind: 'idle' })
  })

  test('son koltuğa aynı anda gelenlerden yalnız biri oturur', async () => {
    for (let round = 0; round < 8; round++) {
      const [owner, ...friends] = await newPlayers(4) as [string, ...string[]]
      const code = await open(owner)
      const results = await Promise.allSettled(friends.map(id => enter(id, code)))
      expect(results.filter(result => result.status === 'fulfilled'), `tur ${round}`).toHaveLength(1)
      for (const result of results) if (result.status === 'rejected') expect(result.reason).toEqual(refusal('davetDolu', 409))
    }
    await expectOnePlaceEach()
  })

  test('iptal, süre dolması ve bilinmeyen kod ayrı açıklanır', async () => {
    const [owner, friend] = await newPlayers(2) as [string, string]
    const cancelled = await open(owner)
    expect(await leaveWait(db.app, owner)).toEqual({ kind: 'idle' })
    await expect(enter(friend, cancelled)).rejects.toEqual(refusal('davetBitti', 410))
    const expired = await open(owner)
    await expireWaits(owner)
    await expect(enter(friend, expired)).rejects.toEqual(refusal('davetBitti', 410))
    await expect(enter(friend, 'AAAAAAAA')).rejects.toEqual(refusal('davetYok', 404))
  })

  test('davet kişinin kendi bekleyişini kapatır ama süren maçından çıkarmaz', async () => {
    const [owner, queued, host, busy, rival] = await newPlayers(5) as [string, string, string, string, string]
    const [first, second] = [await open(owner), await open(host)]
    await join(queued)
    expect(await openRoom(db.app, digest, queued)).toMatchObject({ place: { kind: 'queue' }, code: null })
    expect((await enter(queued, first)).kind).toBe('match')
    await join(rival)
    await join(busy)
    await expect(enter(busy, second)).rejects.toEqual(refusal('macVar', 409))
    expect(await join(host)).toMatchObject({ kind: 'room' })
    await expectOnePlaceEach()
  })

  test('sahibin iptali, davetin kabulü ve kuyruk aynı anda gelince tek sonuç kalır', async () => {
    for (let round = 0; round < 10; round++) {
      const [owner, friend] = await newPlayers(2) as [string, string]
      const code = await open(owner)
      const [left, joined] = await Promise.allSettled([leaveWait(db.app, owner), enter(friend, code), join(friend)])
      const [a, b] = [await place(owner), await place(friend)]
      if (joined.status === 'fulfilled') expect([a, b, left], `tur ${round}`).toEqual([joined.value, joined.value, { status: 'fulfilled', value: joined.value }])
      else expect([a.kind, b.kind], `tur ${round}`).toEqual(['idle', 'queue'])
      await leaveWait(db.app, friend)
    }
    await expectOnePlaceEach()
  })
})

describe('oyuncuya davet', () => {
  let heard: Change[]
  beforeEach(() => { heard = [] })
  const hear = (change: Change) => { heard.push(change) }
  const invite = (owner: string, guest: string) => invitePlayer(db.app, owner, guest, hear)
  const invitesFor = async (id: string) => (await readAlerts(db.app, id)).filter(alert => alert.kind === 'invite')
  const roomOf = async (owner: string) => { const found = await place(owner); if (found.kind !== 'room') throw new Error('Davet açık değil'); return found }

  test('kabul edilince ikisi de aynı maça oturur, haberler doğru kişilere gider', async () => {
    const [owner, guest] = await newPlayers(2) as [string, string]
    const sent = await invite(owner, guest)
    expect(sent).toMatchObject({ fresh: true, place: { kind: 'room', guest: { name: expect.stringContaining('Lobi'), avatar: 'tilki' } } })
    expect(sent.place.kind === 'room' && sent.place.remainingMs).toBeGreaterThan(lobbyPolicy.inviteSeconds * 1000 - 5_000)
    expect(heard).toEqual([{ type: 'friend', userId: guest }])
    // Davet edilen kendi yerini korur, yalnız zilinde görür.
    expect(await place(guest)).toEqual({ kind: 'idle' })
    const [seen] = await invitesFor(guest)
    expect(seen).toMatchObject({ id: (await roomOf(owner)).id, fresh: true })
    expect(await invitesFor(owner)).toEqual([])

    heard = []
    const accepted = await acceptInvite(db.app, guest, seen!.id, hear)
    expect(accepted).toMatchObject({ place: { kind: 'match' }, ownerId: owner })
    expect(await place(owner)).toEqual(accepted.place)
    expect(heard).toEqual([{ type: 'place', userId: owner }])
    // Yanıtı kaçıran cihazın tekrarı aynı maçı alır ve yeniden haber vermez.
    expect(await acceptInvite(db.app, guest, seen!.id, hear)).toEqual({ place: accepted.place, ownerId: null })
    expect([heard.length, await invitesFor(guest)]).toEqual([1, []])
    await expectOnePlaceEach()
  })

  test('aynı kişiye ikinci davet ilkini korur, başkasına davet eskisini kapatır', async () => {
    const [owner, first, second] = await newPlayers(3) as [string, string, string]
    await invite(owner, first)
    const { id } = await roomOf(owner)
    expect((await invite(owner, first)).fresh).toBe(false)
    expect((await roomOf(owner)).id).toBe(id)
    heard = []
    await invite(owner, second)
    expect(heard).toEqual(expect.arrayContaining([{ type: 'friend', userId: first }, { type: 'friend', userId: second }]))
    expect([(await invitesFor(first)).length, (await invitesFor(second)).length]).toEqual([0, 1])
    await expect(acceptInvite(db.app, first, id)).rejects.toEqual(refusal('davetBitti', 410))
    await expectOnePlaceEach()
  })

  test('birbirini davet edenler, aynı anda da olsa, tek maça oturur', async () => {
    for (let round = 0; round < 8; round++) {
      const [a, b] = await newPlayers(2) as [string, string]
      await Promise.all([invite(a, b), invite(b, a)])
      const [left, right] = [await place(a), await place(b)]
      expect(left.kind, `tur ${round}`).toBe('match')
      expect(right).toEqual(left)
    }
    await expectOnePlaceEach()
  })

  test('ret davet edenin bekleyişini bitirir, yinelenen ret hata değildir', async () => {
    const [owner, guest] = await newPlayers(2) as [string, string]
    await invite(owner, guest)
    const { id } = await roomOf(owner)
    heard = []
    for (let i = 0; i < 2; i++) await declineInvite(db.app, guest, id, hear)
    expect(heard).toEqual([{ type: 'place', userId: owner }])
    expect([await place(owner), await invitesFor(guest)]).toEqual([{ kind: 'idle' }, []])
    await expect(acceptInvite(db.app, guest, id)).rejects.toEqual(refusal('davetBitti', 410))
  })

  test('davet eden vazgeçince, kuyruğa girince veya süre dolunca davet düşer', async () => {
    const [owner, guest] = await newPlayers(2) as [string, string]
    await invite(owner, guest)
    heard = []
    expect(await leaveWait(db.app, owner, hear)).toEqual({ kind: 'idle' })
    expect([heard, await invitesFor(guest)]).toEqual([[{ type: 'friend', userId: guest }], []])

    await invite(owner, guest)
    const { id } = await roomOf(owner)
    await expireWaits(owner)
    expect([await place(owner), await invitesFor(guest)]).toEqual([{ kind: 'idle' }, []])
    await expect(acceptInvite(db.app, guest, id)).rejects.toEqual(refusal('davetBitti', 410))
    expect(await place(guest)).toEqual({ kind: 'idle' })
  })

  test('davet yalnız çağrılana açıktır, kodla girilen masa davetle açılmaz', async () => {
    const [owner, guest, stranger] = await newPlayers(3) as [string, string, string]
    await invite(owner, guest)
    const { id } = await roomOf(owner)
    for (const other of [owner, stranger]) {
      await expect(acceptInvite(db.app, other, id)).rejects.toEqual(refusal('davetBitti', 410))
      await expect(declineInvite(db.app, other, id)).rejects.toEqual(refusal('davetBitti', 410))
    }
    const { place: opened } = await openRoom(db.app, digest, stranger)
    await expect(acceptInvite(db.app, guest, opened.kind === 'room' ? opened.id : '')).rejects.toEqual(refusal('davetBitti', 410))
    expect((await roomOf(owner)).id).toBe(id)
  })

  test('maçtaki oyuncu davet edilemez, maçtaki oyuncu davet edemez, kabul süren maçtan çıkarmaz', async () => {
    const [owner, busy, rival] = await newPlayers(3) as [string, string, string]
    await invite(owner, busy)
    const { id } = await roomOf(owner)
    await join(rival)
    expect((await join(busy)).kind).toBe('match')
    await expect(acceptInvite(db.app, busy, id)).rejects.toEqual(refusal('macVar', 409))
    await expect(invite(busy, owner)).rejects.toEqual(refusal('macVar', 409))
    await expect(invite(await newPlayer(), busy)).rejects.toEqual(refusal('oyuncuMacta', 409))
    await expectOnePlaceEach()
  })

  test('kabul, davet edenin iptaliyle yarışınca tek sonuç kalır', async () => {
    for (let round = 0; round < 10; round++) {
      const [owner, guest] = await newPlayers(2) as [string, string]
      await invite(owner, guest)
      const { id } = await roomOf(owner)
      const [left, accepted] = await Promise.allSettled([leaveWait(db.app, owner), acceptInvite(db.app, guest, id)])
      const [a, b] = [await place(owner), await place(guest)]
      if (accepted.status === 'fulfilled') expect([a, b, left], `tur ${round}`).toEqual([accepted.value.place, accepted.value.place, { status: 'fulfilled', value: accepted.value.place }])
      else expect([a.kind, b.kind], `tur ${round}`).toEqual(['idle', 'idle'])
    }
    await expectOnePlaceEach()
  })
})

describe('rövanş', () => {
  async function finished() {
    const [a, b] = await newPlayers(2) as [string, string]
    await join(a)
    const found = await join(b)
    if (found.kind !== 'match') throw new Error('Maç açılmadı')
    await finish(found.id)
    const [A, B] = await seatsOf(found.id) as [string, string]
    return { id: found.id, A, B }
  }

  test('eşzamanlı çift istekte tek maç açılır, renkler değişir, herkes aynı maçı alır', async () => {
    for (let round = 0; round < 6; round++) {
      const { id, A, B } = await finished()
      const votes = await Promise.all((['A', 'B', 'A', 'B'] as const).map(seat => voteRematch(db.app, id, seat, true)))
      const next = (await voteRematch(db.app, id, 'A', true)).matchId
      expect(next, `tur ${round}`).not.toBeNull()
      expect(votes.every(vote => vote.matchId === null || vote.matchId === next)).toBe(true)
      expect((await readRematch(db.app, id, 'B')).matchId).toBe(next)
      expect(await db.app.$count(matches, eq(matches.rematchOf, id))).toBe(1)
      expect(await seatsOf(next!)).toEqual([B, A])
    }
    await expectOnePlaceEach()
  })

  test('tek taraflı, reddedilen ve bayatlayan istek maç açmaz', async () => {
    const { id } = await finished()
    expect(await voteRematch(db.app, id, 'A', true)).toEqual({ accepted: true, rival: 'undecided', matchId: null })
    expect(await readRematch(db.app, id, 'B')).toEqual({ accepted: false, rival: 'accepted', matchId: null })
    expect(await voteRematch(db.app, id, 'B', false)).toMatchObject({ matchId: null })
    expect(await readRematch(db.app, id, 'A')).toEqual({ accepted: true, rival: 'gone', matchId: null })
    // A masadan kalktı ve isteğini yenilemedi, B sonradan kabul etse de A yeni maça alınmaz.
    await db.app.update(rematchVotes).set({ updatedAt: sql`now() - ${lobbyPolicy.rematchSeconds + 1} * interval '1 second'` }).where(eq(rematchVotes.matchId, id))
    expect(await voteRematch(db.app, id, 'B', true)).toEqual({ accepted: true, rival: 'undecided', matchId: null })
    expect(await db.app.$count(matches, eq(matches.rematchOf, id))).toBe(0)
  })

  test('başka yere geçen oyuncu zorla taşınmaz, süren maçta istek kabul edilmez', async () => {
    const { id, A, B } = await finished()
    await voteRematch(db.app, id, 'A', true)
    await join(A)
    expect(await voteRematch(db.app, id, 'B', true)).toMatchObject({ rival: 'gone', matchId: null })
    const other = await newPlayer()
    const found = await join(other)
    expect(await place(A)).toEqual(found)
    expect(await voteRematch(db.app, id, 'B', true)).toMatchObject({ rival: 'gone', matchId: null })
    expect(await place(B)).toEqual({ kind: 'idle' })
    if (found.kind === 'match') await expect(voteRematch(db.app, found.id, 'A', true)).rejects.toEqual(refusal('hamleSirasi', 409))
  })
})

describe('istek denetimi', () => {
  const baseUrl = 'https://sedef.example'
  const services = (): Services => ({ database: db.app, auth: createAuth({ database: db.app, secret, baseUrl }), limiter: createLimiter(db.app, secret), digest, mailer: null, provider: null, notify: silent, push: null, later: () => {}, baseUrl })
  async function session(profile = true) {
    const email = `lobi${++count}@example.test`
    const { auth } = services()
    const otp = await auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
    const { headers, response } = await auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
    const name = 'Oturum ' + [...String(count)].map(digit => 'abcdefghjk'[Number(digit)]).join('x')
    if (profile) await writeProfile(db.app, response.user.id, { ad: name, avatar: 'fok', dil: 'ru' })
    return { userId: response.user.id, name, cookie: headers.getSetCookie().map(line => line.split(';')[0]).join('; ') }
  }
  const call = async (handler: typeof postQueue, cookie: string, body?: object, headers: Record<string, string> = {}) => {
    const response = await serve(() => handler(services(), new Request(`${baseUrl}/api/lobby`, { method: 'POST', headers: { cookie, origin: baseUrl, 'content-type': 'application/json', 'x-real-ip': '10.9.9.9', ...headers }, ...(body && { body: JSON.stringify(body) }) })))
    return { status: response.status, body: await response.json() as Record<string, unknown> }
  }

  test('oturum, profil ve kendi kökü olmadan yer değişmez', async () => {
    const [ready, unfinished] = [await session(), await session(false)]
    for (const handler of [postQueue, postRoom, postJoin, postInvite, deletePlace]) {
      expect((await call(handler, '', { code: 'AAAAAAAA' })).status).toBe(401)
      expect(await call(handler, unfinished.cookie, { code: 'AAAAAAAA' })).toEqual({ status: 403, body: { hata: 'profilEksik' } })
      expect((await call(handler, ready.cookie, { code: 'AAAAAAAA' }, { origin: 'https://kotu.test' })).status).toBe(403)
    }
    expect(await call(getLobby, ready.cookie)).toEqual({ status: 200, body: { place: { kind: 'idle' }, alerts: [] } })
  })

  test('kod iki klavyeyle de yazılır, yanlış denemeler sınırlanır', async () => {
    const [owner, friend] = [await session(), await session()]
    const { body } = await call(postRoom, owner.cookie)
    const code = String(body.code)
    const cyrillic = [...code].map(letter => ({ A: 'А', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', P: 'Р', T: 'Т', X: 'Х', Y: 'У', 3: 'З' } as Record<string, string>)[letter] ?? letter).join('').toLowerCase()
    expect(parseCode(` ${cyrillic.slice(0, 4)}-${cyrillic.slice(4)} `)).toBe(code)
    for (const wrong of ['', 'ABC', 'AAAAAAA0', 'AAAAAAAAA']) expect(await call(postJoin, friend.cookie, { code: wrong })).toEqual({ status: 400, body: { hata: 'davetEksik' } })
    expect((await call(postJoin, friend.cookie, { code: 'AAAAAAAA', url: 'https://kotu.test' })).status).toBe(400)
    for (let i = 0; i < 9; i++) expect((await call(postJoin, friend.cookie, { code: 'AAAAAAAA' })).status).toBe(404)
    expect(await call(postJoin, friend.cookie, { code: cyrillic })).toMatchObject({ status: 200, body: { place: { kind: 'match' } } })
    expect(await call(postJoin, friend.cookie, { code: 'AAAAAAAA' })).toMatchObject({ status: 429, body: { hata: 'cokIstek' } })
  })

  test('davet uçları adla çalışır, kimlik sızdırmaz ve yinelenen daveti sınırlar', async () => {
    const [owner, guest] = [await session(), await session()]
    const send = (body: object) => call(postInvite, owner.cookie, body)
    const reply = (handler: typeof putInvite, cookie: string, id: string) => call((own, request) => handler(own, request, id), cookie)
    for (const body of [{}, { ad: 4 }, { ad: guest.name, id: 'x' }]) expect((await send(body)).status).toBe(400)
    expect(await send({ ad: 'Kimse Yok' })).toEqual({ status: 404, body: { hata: 'oyuncuYok' } })
    expect(await send({ ad: owner.name })).toEqual({ status: 400, body: { hata: 'kendinOlmaz' } })

    const sent = await send({ ad: guest.name.toUpperCase() })
    expect(sent).toMatchObject({ status: 200, body: { place: { kind: 'room', guest: { name: guest.name } } } })
    const { body } = await call(getLobby, guest.cookie)
    const [alert] = (body as LobbyNews).alerts
    expect(alert).toMatchObject({ kind: 'invite', name: owner.name, avatar: 'fok', remainingMs: expect.any(Number) })
    for (const text of [JSON.stringify(sent.body), JSON.stringify(body)]) {
      for (const secret of [owner.userId, guest.userId, '@']) expect(text).not.toContain(secret)
    }

    expect(await reply(putInvite, guest.cookie, 'bozuk')).toEqual({ status: 410, body: { hata: 'davetBitti' } })
    expect(await reply(deleteInvite, guest.cookie, alert!.id)).toEqual({ status: 200, body: { place: { kind: 'idle' }, alerts: [] } })
    for (let i = 0; i < 4; i++) expect((await send({ ad: guest.name })).status).toBe(200)
    expect(await send({ ad: guest.name })).toMatchObject({ status: 429, body: { hata: 'cokIstek' } })
    // Sınır yalnız yeni daveti durdurur, açık olan kabul edilir.
    const [open] = ((await call(getLobby, guest.cookie)).body as LobbyNews).alerts
    expect(await reply(putInvite, guest.cookie, open!.id)).toMatchObject({ status: 200, body: { place: { kind: 'match' }, alerts: [] } })
  })

  test('rövanş ucu yalnız katılımcıya ve tam istenen alana açıktır', async () => {
    const [first, second, third] = [await session(), await session(), await session()]
    await join(first.userId)
    const found = await join(second.userId)
    if (found.kind !== 'match') throw new Error('Maç açılmadı')
    await finish(found.id)
    const vote = (cookie: string, body: object) => call((own, request) => postRematch(own, request, found.id), cookie, body)
    expect((await vote(third.cookie, { accept: true })).status).toBe(404)
    for (const body of [{}, { accept: 'true' }, { accept: true, matchId: 'x' }]) expect((await vote(first.cookie, body)).status).toBe(400)
    expect(await vote(first.cookie, { accept: true })).toEqual({ status: 200, body: { rematch: { accepted: true, rival: 'undecided', matchId: null }, says: [] } })
  })
})
