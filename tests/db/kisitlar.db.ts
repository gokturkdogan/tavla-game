import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { encodeState, initialState } from '@/game'
import { transact } from '@/server/db/client'
import { commandReceipts, matchEvents, matches, matchPlayers, playerSlots, profiles, queueEntries, rematchVotes, rooms, user } from '@/server/db/schema'
import { createMatch } from '@/server/match/store'
import { addUser, rejection, testDatabase } from './ortam'

const db = testDatabase()
const soon = () => new Date(Date.now() + 60_000)
const hash = (digit: string) => digit.repeat(64)

let ali: string, vera: string, deniz: string
beforeEach(async () => {
  [ali, vera, deniz] = [await addUser(db.app), await addUser(db.app), await addUser(db.app)]
})
const open = (A: string, B: string, rematchOf?: string) => transact(db.app, tx => createMatch(tx, { A, B }, rematchOf))

describe('profil', () => {
  const profile = (userId: string, name: string) => ({ userId, displayName: name, nameKey: name.toLowerCase(), avatarId: 'tilki', locale: 'tr' }) as const

  test('kullanıcı başına tek profil ve benzersiz ad', async () => {
    await db.app.insert(profiles).values(profile(ali, 'Kaptan'))
    expect(await rejection(db.app.insert(profiles).values(profile(ali, 'Başka')))).toBe('23505 profiles_pkey')
    expect(await rejection(db.app.insert(profiles).values(profile(vera, 'KAPTAN')))).toBe('23505 profiles_name_key_unique')
    expect(await rejection(db.app.insert(profiles).values(profile('olmayan', 'Hayalet')))).toBe('23503 profiles_user_id_auth_users_id_fk')
  })

  test('aynı anda alınan addan yalnız biri kalır', async () => {
    const results = await Promise.allSettled([ali, vera, deniz].map(id => db.app.insert(profiles).values(profile(id, 'Yarışan'))))
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
  })

  test('katalog dışı avatar, dil ve hatalı ad giremez', async () => {
    const write = (change: object) => rejection(db.app.insert(profiles).values({ ...profile(ali, 'Geçerli'), ...change }))
    expect(await write({ avatarId: 'https://ornek' })).toBe('23514 profiles_avatar_id_check')
    expect(await write({ locale: 'en' })).toBe('23514 profiles_locale_check')
    expect(await write({ displayName: ' Boşluk' })).toBe('23514 profiles_display_name_check')
    expect(await write({ displayName: 'ab' })).toBe('23514 profiles_display_name_check')
  })
})

describe('koltuk ve maç', () => {
  test('aynı koltuğa ikinci kişi, aynı maça ikinci kez aynı kişi oturamaz', async () => {
    const [match] = await db.app.insert(matches).values({ state: encodeState(initialState) }).returning()
    const seat = (userId: string, name: 'A' | 'B') => db.app.insert(matchPlayers).values({ matchId: match!.id, seat: name, userId })
    await seat(ali, 'A')
    expect(await rejection(seat(vera, 'A'))).toBe('23505 match_players_pkey')
    expect(await rejection(seat(ali, 'B'))).toMatch(/^23505 match_players_/)
    expect(await rejection(seat(vera, 'C' as 'A'))).toBe('23514 match_players_seat_check')
  })

  test('kullanıcı iki aktif maçta olamaz, yer kaydı atlansa bile', async () => {
    await open(ali, vera)
    expect(await rejection(open(ali, deniz))).toBe('23505 match_players_one_active_key')
    expect(await rejection(open(deniz, vera))).toBe('23505 match_players_one_active_key')
    // Başarısız kurulum üçüncü oyuncuda iz bırakmaz.
    expect(await db.app.select().from(playerSlots).where(eq(playerSlots.userId, deniz))).toEqual([])
    expect(await db.app.select().from(matchPlayers).where(eq(matchPlayers.userId, deniz))).toEqual([])
  })

  test('aynı oyuncuyu isteyen eşzamanlı kurulumlardan yalnız biri başarılı olur', async () => {
    const others = await Promise.all(Array.from({ length: 5 }, () => addUser(db.app)))
    const results = await Promise.allSettled(others.map((other, index) => (index % 2 ? open(ali, other) : open(other, ali))))
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
    expect(await db.app.select().from(matchPlayers).where(eq(matchPlayers.userId, ali))).toHaveLength(1)
  })

  test('kişi kendisiyle maç açamaz', async () => {
    expect(await rejection(open(ali, ali))).toMatch(/^23505 match_players_/)
  })
})

describe('olay ve makbuz', () => {
  test('aynı sürüm iki kez yazılamaz, yabancı veya sahipsiz olay giremez', async () => {
    const matchId = await open(ali, vera)
    const write = (revision: number, payload: object, id = matchId) => db.app.insert(matchEvents).values({ matchId: id, revision, payload })
    await write(1, { type: 'opening', dice: { A: 6, B: 1 } })
    expect(await rejection(write(1, { type: 'roll', player: 'A', dice: [1, 2] }))).toBe('23505 match_events_pkey')
    expect(await rejection(write(0, { type: 'opening' }))).toBe('23514 match_events_revision_check')
    expect(await rejection(write(2, { type: 'hile', player: 'A' }))).toBe('23514 match_events_type_check')
    expect(await rejection(write(2, { type: 'roll' }))).toBe('23514 match_events_actor_check')
    expect(await rejection(write(2, { player: 'A' }))).toBe('23502')
    expect(await rejection(write(2, { type: 'roll', player: 'C' }))).toBe('23503 match_events_actor_fkey')
    expect(await rejection(write(1, { type: 'opening' }, randomUUID()))).toBe('23503 match_events_match_id_matches_id_fk')
  })

  test('aynı komut kimliği aynı kapsamda bir kez yazılır', async () => {
    const receipt = { actorId: ali, scope: 'match:1', commandId: randomUUID(), bodyHash: hash('a'), resultRevision: 3 }
    await db.app.insert(commandReceipts).values(receipt)
    expect(await rejection(db.app.insert(commandReceipts).values({ ...receipt, bodyHash: hash('b') }))).toBe('23505 command_receipts_pkey')
    await db.app.insert(commandReceipts).values([{ ...receipt, scope: 'match:2' }, { ...receipt, actorId: vera }])
    expect(await rejection(db.app.insert(commandReceipts).values({ ...receipt, commandId: randomUUID(), bodyHash: 'düz metin' }))).toBe('23514 command_receipts_body_hash_check')
  })
})

describe('bekleme ve yer kaydı', () => {
  const queue = async (userId: string) => (await db.app.insert(queueEntries).values({ userId, expiresAt: soon() }).returning())[0]!.id
  const room = async (ownerId: string, codeHash: string) => (await db.app.insert(rooms).values({ ownerId, codeHash, expiresAt: soon() }).returning())[0]!.id
  const slot = (values: typeof playerSlots.$inferInsert) => db.app.insert(playerSlots).values(values)

  test('kullanıcının tek yeri olur ve tam bir hedefi gösterir', async () => {
    const [queueEntryId, roomId] = [await queue(ali), await room(ali, hash('1'))]
    expect(await rejection(slot({ userId: ali }))).toBe('23514 player_slots_target_check')
    expect(await rejection(slot({ userId: ali, queueEntryId, roomId }))).toBe('23514 player_slots_target_check')
    await slot({ userId: ali, queueEntryId })
    expect(await rejection(slot({ userId: ali, roomId }))).toBe('23505 player_slots_pkey')
  })

  test('başkasının veya kapanmış kaydın yeri alınamaz', async () => {
    const [queueEntryId, roomId, matchId] = [await queue(ali), await room(ali, hash('2')), await open(ali, vera)]
    expect(await rejection(slot({ userId: deniz, queueEntryId }))).toBe('23503 player_slots_queue_fkey')
    expect(await rejection(slot({ userId: deniz, roomId }))).toBe('23503 player_slots_room_fkey')
    expect(await rejection(slot({ userId: deniz, matchId }))).toBe('23503 player_slots_match_fkey')
    const closed = await queue(deniz)
    await db.app.update(queueEntries).set({ status: 'closed' }).where(eq(queueEntries.id, closed))
    expect(await rejection(slot({ userId: deniz, queueEntryId: closed }))).toBe('23503 player_slots_queue_fkey')
  })

  test('yer kaydı dururken bekleyiş kapatılamaz', async () => {
    const queueEntryId = await queue(ali)
    await slot({ userId: ali, queueEntryId })
    const close = () => db.app.update(queueEntries).set({ status: 'closed' }).where(eq(queueEntries.id, queueEntryId))
    expect(await rejection(close())).toBe('23503 player_slots_queue_fkey')
    await db.app.delete(playerSlots).where(eq(playerSlots.userId, ali))
    await close()
  })

  test('kullanıcı başına tek aktif kuyruk ve oda, aktif odalarda benzersiz kod', async () => {
    await queue(ali)
    expect(await rejection(queue(ali))).toBe('23505 queue_entries_one_active_key')
    await room(ali, hash('3'))
    expect(await rejection(room(ali, hash('4')))).toBe('23505 rooms_one_active_key')
    expect(await rejection(room(vera, hash('3')))).toBe('23505 rooms_active_code_key')
    await db.app.update(rooms).set({ status: 'closed' }).where(eq(rooms.codeHash, hash('3')))
    await room(vera, hash('3'))
  })

  test('eşleşen oda maçını göstermek zorundadır, kod düz yazılamaz', async () => {
    const id = await room(ali, hash('5'))
    expect(await rejection(db.app.update(rooms).set({ status: 'matched' }).where(eq(rooms.id, id)))).toBe('23514 rooms_match_check')
    expect(await rejection(room(vera, 'ABCD2345'))).toBe('23514 rooms_code_hash_check')
  })

  test('masa ya kodla ya davetle açılır, kimse kendini davet edemez', async () => {
    const seat = (values: Partial<typeof rooms.$inferInsert>) => rejection(db.app.insert(rooms).values({ ownerId: ali, expiresAt: soon(), ...values }).then(() => {}))
    expect(await seat({})).toBe('23514 rooms_entry_check')
    expect(await seat({ codeHash: hash('6'), guestId: vera })).toBe('23514 rooms_entry_check')
    expect(await seat({ guestId: ali })).toBe('23514 rooms_guest_check')
    await db.app.insert(rooms).values({ ownerId: ali, guestId: vera, expiresAt: soon() })
    expect(await seat({ guestId: deniz })).toBe('23505 rooms_one_active_key')
  })
})

describe('rövanş ve hesap', () => {
  test('oyuncu başına tek tercih, yalnız o maçın oyuncusundan', async () => {
    const matchId = await open(ali, vera)
    await db.app.insert(rematchVotes).values({ matchId, userId: ali, accepted: true })
    expect(await rejection(db.app.insert(rematchVotes).values({ matchId, userId: ali, accepted: false }))).toBe('23505 rematch_votes_pkey')
    expect(await rejection(db.app.insert(rematchVotes).values({ matchId, userId: deniz, accepted: true }))).toBe('23503 rematch_votes_player_fkey')
  })

  test('eski maçtan en fazla bir yeni maç doğar', async () => {
    const old = await open(ali, vera)
    const [can, ece] = [await addUser(db.app), await addUser(db.app)]
    await open(deniz, can, old)
    expect(await rejection(open(ece, await addUser(db.app), old))).toBe('23505 matches_rematch_of_unique')
  })

  test('aynı e-posta ikinci hesap açamaz', async () => {
    expect(await rejection(db.app.insert(user).values({ id: 'kopya', name: '', email: `${ali}@example.test` }))).toBe('23505 auth_users_email_unique')
  })
})
