import { bigint, boolean, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

/**
 * Better Auth 1.7.32 çekirdeği, e-posta OTP ve veritabanında istek sınırı için gereken tablolar.
 * Dışa aktarılan adlar ve alan anahtarları Drizzle adaptörünün model adlarıdır, değiştirme.
 * Kaynak `auth generate` çıktısı. Fark yalnız tablo adları ve timestamptz. `tests/db/sema.db.ts` eşleşmeyi denetler.
 */
const at = (name: string) => timestamp(name, { withTimezone: true })
const now = () => new Date()

export const user = pgTable('auth_users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: at('created_at').defaultNow().notNull(),
  updatedAt: at('updated_at').defaultNow().$onUpdate(now).notNull(),
})

export const session = pgTable('auth_sessions', {
  id: text('id').primaryKey(),
  expiresAt: at('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: at('created_at').defaultNow().notNull(),
  updatedAt: at('updated_at').defaultNow().$onUpdate(now).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
}, table => [index().on(table.userId)])

export const account = pgTable('auth_accounts', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: at('access_token_expires_at'),
  refreshTokenExpiresAt: at('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: at('created_at').defaultNow().notNull(),
  updatedAt: at('updated_at').defaultNow().$onUpdate(now).notNull(),
}, table => [index().on(table.userId)])

export const verification = pgTable('auth_verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: at('expires_at').notNull(),
  createdAt: at('created_at').defaultNow().notNull(),
  updatedAt: at('updated_at').defaultNow().$onUpdate(now).notNull(),
}, table => [index().on(table.identifier)])

export const rateLimit = pgTable('auth_rate_limits', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})
