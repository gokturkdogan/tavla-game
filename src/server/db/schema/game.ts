import { sql, type AnyColumn } from 'drizzle-orm'
import {
  bigint, boolean, check, date, foreignKey, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, unique, uniqueIndex, uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import { avatarIds } from '../../../avatars.ts'
import { locales } from '../../../i18n/locale.ts'
import { sayIds } from '../../../says.ts'
import { boardSetIds, checkerSetIds, diceSetIds, effectIds, frameIds, HOOKAH_SLOT, hookahIds, itemIds, treatIds, type ItemId } from '../../../shop.ts'
import { session, user } from './auth.ts'

const at = (name: string) => timestamp(name, { withTimezone: true })
const createdAt = () => at('created_at').defaultNow().notNull()
const updatedAt = () => at('updated_at').defaultNow().$onUpdate(() => new Date()).notNull()
const userId = (name = 'user_id') => text(name).notNull().references(() => user.id, { onDelete: 'restrict' })

const oneOf = (column: AnyColumn, values: readonly string[]) =>
  sql`${column} in (${sql.raw(values.map(value => `'${value}'`).join(', '))})`
const isSha256 = (column: AnyColumn) => sql`${column} ~ '^[0-9a-f]{64}$'`
const isActive = (column: AnyColumn) => sql`${column} = 'active'`
const count = (name: string) => integer(name).notNull().default(0)
/** Birikim sütunları maçta ve cüzdanda aynıdır, biten maçın satırı cüzdana olduğu gibi eklenir. */
const earnings = () => ({
  points: count('points'), gold: count('gold'), doubles: count('doubles'), doors: count('doors'), hits: count('hits'), borneOff: count('borne_off'),
})

const seats = ['A', 'B'] as const
/** Bekleyişlerde ve maçta canlı durum aynı sözcüktür. `player_slots` hedefini bu sözcükle bağlar. */
const waitStatuses = ['active', 'matched', 'closed'] as const
const matchStatuses = ['active', 'finished'] as const

/** Hesapta kalan kozmetik. Bir kez alınır, silinmez. `price` alındığı günün fiyatıdır. */
export const ownedItems = pgTable('owned_items', {
  userId: userId(),
  itemId: text('item_id').$type<ItemId>().notNull(),
  price: integer('price').notNull(),
  createdAt: createdAt(),
}, table => [
  primaryKey({ name: 'owned_items_pkey', columns: [table.userId, table.itemId] }),
  check('owned_items_item_id_check', oneOf(table.itemId, itemIds)),
  check('owned_items_price_check', sql`${table.price} > 0`),
])

/** Puan yalnız artar, altın harcanınca azalır. Satır ilk ödülle doğar. */
export const wallets = pgTable('wallets', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'restrict' }),
  ...earnings(),
  updatedAt: updatedAt(),
}, table => [
  index('wallets_points_idx').on(table.points.desc(), table.userId),
  check('wallets_gold_check', sql`${table.gold} >= 0`),
  check('wallets_points_check', sql`${table.points} >= 0`),
])

/** Açılan günlük sandıklar. Günde tek satır olur, silinmez. `item_id` hediye ürünü, yoksa null. */
export const dailyClaims = pgTable('daily_claims', {
  userId: userId(),
  /** Türkiye günü. Sunucu yazar. */
  day: date('day', { mode: 'string' }).notNull(),
  streak: integer('streak').notNull(),
  gold: integer('gold').notNull(),
  itemId: text('item_id').$type<ItemId>(),
  createdAt: createdAt(),
}, table => [
  primaryKey({ columns: [table.userId, table.day] }),
  // Hediye ürün aynı işlemde oyuncunun olur.
  foreignKey({ name: 'daily_claims_item_fkey', columns: [table.userId, table.itemId], foreignColumns: [ownedItems.userId, ownedItems.itemId] }),
  check('daily_claims_streak_check', sql`${table.streak} > 0`),
  check('daily_claims_gold_check', sql`${table.gold} > 0`),
])

/** Oyun profili. E-posta yalnız `auth_users` içindedir. */
export const profiles = pgTable('profiles', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  displayName: text('display_name').notNull(),
  /** Görünen adın normalize hali. Benzersizlik bunun üzerindendir. */
  nameKey: text('name_key').notNull().unique(),
  avatarId: text('avatar_id', { enum: avatarIds }).notNull(),
  locale: text('locale', { enum: locales }).notNull(),
  frameId: text('frame_id', { enum: frameIds }),
  effectId: text('effect_id', { enum: effectIds }),
  checkersId: text('checkers_id', { enum: checkerSetIds }),
  diceId: text('dice_id', { enum: diceSetIds }),
  boardId: text('board_id', { enum: boardSetIds }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, table => [
  // Takılan her ürün alınmış olmalıdır.
  foreignKey({ name: 'profiles_frame_fkey', columns: [table.userId, table.frameId], foreignColumns: [ownedItems.userId, ownedItems.itemId] }),
  foreignKey({ name: 'profiles_effect_fkey', columns: [table.userId, table.effectId], foreignColumns: [ownedItems.userId, ownedItems.itemId] }),
  foreignKey({ name: 'profiles_checkers_fkey', columns: [table.userId, table.checkersId], foreignColumns: [ownedItems.userId, ownedItems.itemId] }),
  foreignKey({ name: 'profiles_dice_fkey', columns: [table.userId, table.diceId], foreignColumns: [ownedItems.userId, ownedItems.itemId] }),
  foreignKey({ name: 'profiles_board_fkey', columns: [table.userId, table.boardId], foreignColumns: [ownedItems.userId, ownedItems.itemId] }),
  check('profiles_frame_id_check', oneOf(table.frameId, frameIds)),
  check('profiles_effect_id_check', oneOf(table.effectId, effectIds)),
  check('profiles_checkers_id_check', oneOf(table.checkersId, checkerSetIds)),
  check('profiles_dice_id_check', oneOf(table.diceId, diceSetIds)),
  check('profiles_board_id_check', oneOf(table.boardId, boardSetIds)),
  check('profiles_display_name_check', sql`char_length(${table.displayName}) between 3 and 20 and ${table.displayName} = btrim(${table.displayName})`),
  check('profiles_name_key_check', sql`${table.nameKey} <> ''`),
  check('profiles_avatar_id_check', oneOf(table.avatarId, avatarIds)),
  check('profiles_locale_check', oneOf(table.locale, locales)),
])

/**
 * İki oyuncunun arkadaşlığı veya bekleyen isteği. Bir ikilinin yönü ne olursa olsun tek satırı vardır.
 * Reddedilen, geri çekilen ve biten arkadaşlık silinir. Ekrana kullanıcı kimliği değil `id` gider.
 */
export const friendships = pgTable('friendships', {
  id: uuid('id').primaryKey().defaultRandom(),
  senderId: userId('sender_id'),
  receiverId: userId('receiver_id'),
  /** Boşsa istek yanıt bekler. */
  acceptedAt: at('accepted_at'),
  /** İsteği gönderen, kabul haberini gördü. Boşsa haber zilde sayılır. */
  seenAt: at('seen_at'),
  createdAt: createdAt(),
}, table => [
  uniqueIndex('friendships_pair_key').on(sql`least(${table.senderId}, ${table.receiverId})`, sql`greatest(${table.senderId}, ${table.receiverId})`),
  index('friendships_sender_idx').on(table.senderId),
  index('friendships_receiver_idx').on(table.receiverId),
  check('friendships_pair_check', sql`${table.senderId} <> ${table.receiverId}`),
])

/** Oyun kapalıyken de bildirim alan cihaz. Oturuma bağlıdır, çıkış yapınca kendiliğinden silinir. */
export const pushDevices = pgTable('push_devices', {
  sessionId: text('session_id').primaryKey().references(() => session.id, { onDelete: 'cascade' }),
  /** Tarayıcının bildirim servisindeki adresi. Bilen o cihaza ileti yollamayı deneyebilir, ekrana ve kayda yazılmaz. */
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  createdAt: createdAt(),
})

/**
 * `state` tahta, sıra ve zar için tek doğruluk kaynağıdır (`encodeState` biçimi, `v` kural sürümü).
 * `rules_version`, `phase` ve `turn` ondan üretilir, elle yazılamaz. Teslim ve süre aşımında tahta bitmediği için
 * sonuç sütunları ayrıca tutulur, tahtada biten maçta `state` ile aynı olmak zorundadır.
 */
export const matches = pgTable('matches', {
  id: uuid('id').primaryKey().defaultRandom(),
  status: text('status', { enum: matchStatuses }).notNull().default('active'),
  /** Son olayın sırası. Her olayda bir artar. */
  revision: integer('revision').notNull().default(0),
  state: jsonb('state').notNull(),
  rulesVersion: smallint('rules_version').notNull().generatedAlwaysAs(sql`((state ->> 'v')::smallint)`),
  phase: text('phase', { enum: ['opening', 'roll', 'move', 'over'] }).notNull().generatedAlwaysAs(sql`(state ->> 'phase')`),
  turn: text('turn', { enum: seats }).generatedAlwaysAs(sql`(state ->> 'player')`),
  deadlineAt: at('deadline_at'),
  winner: text('winner', { enum: seats }),
  winKind: text('win_kind', { enum: ['normal', 'mars', 'katmerli'] }),
  points: smallint('points'),
  endReason: text('end_reason', { enum: ['board', 'resign', 'timeout'] }),
  finishedAt: at('finished_at'),
  /** Benzersiz olduğu için bir maçtan en fazla bir rövanş doğar. */
  rematchOf: uuid('rematch_of').unique().references((): AnyPgColumn => matches.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, table => [
  unique('matches_id_status_key').on(table.id, table.status),
  index('matches_deadline_idx').on(table.deadlineAt).where(isActive(table.status)),
  check('matches_status_check', oneOf(table.status, matchStatuses)),
  check('matches_revision_check', sql`${table.revision} >= 0`),
  check('matches_phase_check', oneOf(table.phase, ['opening', 'roll', 'move', 'over'])),
  check('matches_turn_check', sql`(${table.phase} in ('roll', 'move')) = (${table.turn} is not null) and (${table.turn} is null or ${oneOf(table.turn, seats)})`),
  check('matches_deadline_check', sql`(${table.status} = 'active' and ${table.phase} in ('roll', 'move')) = (${table.deadlineAt} is not null)`),
  check('matches_result_check', sql`num_nonnulls(${table.winner}, ${table.winKind}, ${table.points}, ${table.endReason}, ${table.finishedAt}) = case ${table.status} when 'finished' then 5 else 0 end`),
  check('matches_winner_check', oneOf(table.winner, seats)),
  check('matches_points_check', sql`${table.points} = case ${table.winKind} when 'normal' then 1 when 'mars' then 2 when 'katmerli' then 3 else 0 end`),
  check('matches_end_reason_check', oneOf(table.endReason, ['board', 'resign', 'timeout'])),
  check('matches_board_result_check', sql`(${table.phase} = 'over') = (${table.endReason} is not distinct from 'board') and (${table.phase} <> 'over' or (${table.state} #>> '{result,winner}' is not distinct from ${table.winner} and ${table.state} #>> '{result,kind}' is not distinct from ${table.winKind}))`),
  check('matches_rematch_check', sql`${table.rematchOf} <> ${table.id}`),
])

/**
 * `match_status` elle güncellenmez, maç durumunu `on update cascade` ile izler.
 * Kısmi benzersiz indeks böylece bir kullanıcının iki aktif maçta yer almasını doğrudan engeller.
 */
export const matchPlayers = pgTable('match_players', {
  matchId: uuid('match_id').notNull(),
  seat: text('seat', { enum: seats }).notNull(),
  userId: userId(),
  matchStatus: text('match_status', { enum: matchStatuses }).notNull().default('active'),
}, table => [
  primaryKey({ name: 'match_players_pkey', columns: [table.matchId, table.seat] }),
  unique('match_players_user_key').on(table.matchId, table.userId),
  unique('match_players_status_key').on(table.matchId, table.userId, table.matchStatus),
  uniqueIndex('match_players_one_active_key').on(table.userId).where(isActive(table.matchStatus)),
  index('match_players_user_idx').on(table.userId),
  foreignKey({ name: 'match_players_match_fkey', columns: [table.matchId, table.matchStatus], foreignColumns: [matches.id, matches.status] }).onUpdate('cascade'),
  check('match_players_seat_check', oneOf(table.seat, seats)),
])

/** Yalnız eklenir. Uygulama rolü bu satırları değiştiremez ve silemez. `payload` motorun eylemi, teslim veya süre aşımıdır. */
export const matchEvents = pgTable('match_events', {
  matchId: uuid('match_id').notNull().references(() => matches.id),
  revision: integer('revision').notNull(),
  payload: jsonb('payload').notNull(),
  type: text('type', { enum: ['opening', 'roll', 'turn', 'resign', 'timeout'] }).notNull().generatedAlwaysAs(sql`(payload ->> 'type')`),
  /** Eylemin sahibi olan koltuk. Açılışı sunucu atar, sahibi yoktur. */
  actor: text('actor', { enum: seats }).generatedAlwaysAs(sql`(payload ->> 'player')`),
  createdAt: createdAt(),
}, table => [
  primaryKey({ name: 'match_events_pkey', columns: [table.matchId, table.revision] }),
  foreignKey({ name: 'match_events_actor_fkey', columns: [table.matchId, table.actor], foreignColumns: [matchPlayers.matchId, matchPlayers.seat] }),
  check('match_events_revision_check', sql`${table.revision} >= 1`),
  check('match_events_type_check', oneOf(table.type, ['opening', 'roll', 'turn', 'resign', 'timeout'])),
  check('match_events_actor_check', sql`(${table.type} = 'opening') = (${table.actor} is null)`),
])

/** Koltuğun bu maçta kazandıkları. Olaylarla aynı işlemde yürür, maç bitince cüzdana eklenir. İlk kazançtan önce satır yoktur. */
export const matchScores = pgTable('match_scores', {
  matchId: uuid('match_id').notNull(),
  seat: text('seat', { enum: seats }).notNull(),
  ...earnings(),
}, table => [
  primaryKey({ name: 'match_scores_pkey', columns: [table.matchId, table.seat] }),
  foreignKey({ name: 'match_scores_player_fkey', columns: [table.matchId, table.seat], foreignColumns: [matchPlayers.matchId, matchPlayers.seat] }),
  check('match_scores_earnings_check', sql`least(${table.points}, ${table.gold}, ${table.doubles}, ${table.doors}, ${table.hits}, ${table.borneOff}) >= 0`),
])

/**
 * Masaya konan ikramların kaydı. Satır silinmez: aynı yere sonradan gelen ikram öncekini masadan kaldırır.
 * `seat` ikramın önüne konduğu koltuktur. `gift` ise altını rakibi vermiştir.
 * `command_id` yinelenen isteğin ikinci kez altın almasını engeller.
 */
export const matchTreats = pgTable('match_treats', {
  /** Maç kilidi altında artar, sipariş sırası budur. */
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  matchId: uuid('match_id').notNull(),
  seat: text('seat', { enum: seats }).notNull(),
  slot: smallint('slot').notNull(),
  itemId: text('item_id', { enum: treatIds }).notNull(),
  price: integer('price').notNull(),
  gift: boolean('gift').notNull().default(false),
  commandId: uuid('command_id').notNull(),
  createdAt: createdAt(),
}, table => [
  unique('match_treats_command_key').on(table.matchId, table.commandId),
  foreignKey({ name: 'match_treats_player_fkey', columns: [table.matchId, table.seat], foreignColumns: [matchPlayers.matchId, matchPlayers.seat] }),
  check('match_treats_slot_check', sql`${table.slot} between 0 and ${sql.raw(String(HOOKAH_SLOT))}`),
  check('match_treats_hookah_check', sql`(${table.slot} = ${sql.raw(String(HOOKAH_SLOT))}) = (${oneOf(table.itemId, hookahIds)})`),
  check('match_treats_item_id_check', oneOf(table.itemId, treatIds)),
  check('match_treats_price_check', sql`${table.price} > 0`),
])

/**
 * Koltuğun maçtaki son hazır sözü. Geçmiş tutulmaz, yeni söz aynı satıra yazılır. Maçın olayı değildir, sürümünü artırmaz.
 * `no` koltuğun söz sayısıdır, `said_at` bekleme süresini ölçer.
 */
export const matchSays = pgTable('match_says', {
  matchId: uuid('match_id').notNull(),
  seat: text('seat', { enum: seats }).notNull(),
  sayId: text('say_id', { enum: sayIds }).notNull(),
  no: integer('no').notNull().default(1),
  saidAt: at('said_at').notNull(),
}, table => [
  primaryKey({ name: 'match_says_pkey', columns: [table.matchId, table.seat] }),
  foreignKey({ name: 'match_says_player_fkey', columns: [table.matchId, table.seat], foreignColumns: [matchPlayers.matchId, matchPlayers.seat] }),
  check('match_says_say_id_check', oneOf(table.sayId, sayIds)),
  check('match_says_no_check', sql`${table.no} > 0`),
])

/** Rakip bekleyen masa. Ya kodu bilen herkese ya da yalnız adıyla çağrılan oyuncuya (`guest_id`) açıktır. */
export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: userId('owner_id'),
  /** Davet kodunun özeti. Kodun kendisi saklanmaz. */
  codeHash: text('code_hash'),
  guestId: text('guest_id').references(() => user.id, { onDelete: 'restrict' }),
  status: text('status', { enum: waitStatuses }).notNull().default('active'),
  expiresAt: at('expires_at').notNull(),
  matchId: uuid('match_id').unique().references(() => matches.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, table => [
  unique('rooms_slot_key').on(table.id, table.ownerId, table.status),
  uniqueIndex('rooms_active_code_key').on(table.codeHash).where(isActive(table.status)),
  uniqueIndex('rooms_one_active_key').on(table.ownerId).where(isActive(table.status)),
  index('rooms_guest_idx').on(table.guestId).where(isActive(table.status)),
  check('rooms_entry_check', sql`num_nonnulls(${table.codeHash}, ${table.guestId}) = 1`),
  check('rooms_guest_check', sql`${table.guestId} <> ${table.ownerId}`),
  check('rooms_code_hash_check', isSha256(table.codeHash)),
  check('rooms_status_check', oneOf(table.status, waitStatuses)),
  check('rooms_match_check', sql`(${table.status} = 'matched') = (${table.matchId} is not null)`),
  check('rooms_expires_at_check', sql`${table.expiresAt} > ${table.createdAt}`),
])

export const queueEntries = pgTable('queue_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  status: text('status', { enum: waitStatuses }).notNull().default('active'),
  queuedAt: at('queued_at').defaultNow().notNull(),
  expiresAt: at('expires_at').notNull(),
  matchId: uuid('match_id').references(() => matches.id),
  updatedAt: updatedAt(),
}, table => [
  unique('queue_entries_slot_key').on(table.id, table.userId, table.status),
  uniqueIndex('queue_entries_one_active_key').on(table.userId).where(isActive(table.status)),
  index('queue_entries_waiting_idx').on(table.queuedAt).where(isActive(table.status)),
  check('queue_entries_status_check', oneOf(table.status, waitStatuses)),
  check('queue_entries_match_check', sql`(${table.status} = 'matched') = (${table.matchId} is not null)`),
  check('queue_entries_expires_at_check', sql`${table.expiresAt} > ${table.queuedAt}`),
])

/**
 * Kullanıcının tek yeri: kuyruk, oda veya maç. Hedef kullanıcının kendi kaydı ve hâlâ aktif olmak zorundadır.
 * Bu yüzden hedef kapanmadan önce aynı işlemde satır silinir.
 */
export const playerSlots = pgTable('player_slots', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'restrict' }),
  queueEntryId: uuid('queue_entry_id'),
  roomId: uuid('room_id'),
  matchId: uuid('match_id'),
  targetStatus: text('target_status').notNull().generatedAlwaysAs(sql`'active'::text`),
  createdAt: createdAt(),
}, table => [
  index('player_slots_match_idx').on(table.matchId),
  check('player_slots_target_check', sql`num_nonnulls(${table.queueEntryId}, ${table.roomId}, ${table.matchId}) = 1`),
  foreignKey({ name: 'player_slots_queue_fkey', columns: [table.queueEntryId, table.userId, table.targetStatus], foreignColumns: [queueEntries.id, queueEntries.userId, queueEntries.status] }),
  foreignKey({ name: 'player_slots_room_fkey', columns: [table.roomId, table.userId, table.targetStatus], foreignColumns: [rooms.id, rooms.ownerId, rooms.status] }),
  foreignKey({ name: 'player_slots_match_fkey', columns: [table.matchId, table.userId, table.targetStatus], foreignColumns: [matchPlayers.matchId, matchPlayers.userId, matchPlayers.matchStatus] }),
])

/** Bir komut kimliği aynı kapsamda bir kez uygulanır. Farklı gövde `body_hash` ile ayırt edilir. */
export const commandReceipts = pgTable('command_receipts', {
  actorId: userId('actor_id'),
  scope: text('scope').notNull(),
  commandId: uuid('command_id').notNull(),
  bodyHash: text('body_hash').notNull(),
  resultRevision: integer('result_revision').notNull(),
  createdAt: createdAt(),
}, table => [
  primaryKey({ name: 'command_receipts_pkey', columns: [table.actorId, table.scope, table.commandId] }),
  index('command_receipts_created_at_idx').on(table.createdAt),
  check('command_receipts_scope_check', sql`char_length(${table.scope}) between 1 and 64`),
  check('command_receipts_body_hash_check', isSha256(table.bodyHash)),
  check('command_receipts_revision_check', sql`${table.resultRevision} >= 0`),
])

export const rematchVotes = pgTable('rematch_votes', {
  matchId: uuid('match_id').notNull(),
  userId: text('user_id').notNull(),
  accepted: boolean('accepted').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, table => [
  primaryKey({ name: 'rematch_votes_pkey', columns: [table.matchId, table.userId] }),
  foreignKey({ name: 'rematch_votes_player_fkey', columns: [table.matchId, table.userId], foreignColumns: [matchPlayers.matchId, matchPlayers.userId] }),
])
