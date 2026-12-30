import { readdirSync, readFileSync } from 'node:fs'
import { getAuthTables } from 'better-auth/db'
import { emailOTP } from 'better-auth/plugins'
import { getTableColumns, sql } from 'drizzle-orm'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import { describe, expect, inject, test } from 'vitest'
import * as schema from '@/server/db/schema'
import { inspectAppRole, migrationsFolder, withClient } from '../../scripts/db/admin.ts'
import { rejection, testDatabase } from './ortam'

const db = testDatabase()

test('ilk migration boş veritabanını kurar, ikincisi hiçbir şey uygulamaz', () => {
  const [first, second] = inject('migrationRuns')
  expect(first?.pending).toBeGreaterThan(0)
  expect(second).toEqual({ pending: 0, applied: first?.applied })
})

test('şema kodu ile son migration arasında fark yok', async () => {
  const last = readdirSync(`${migrationsFolder}/meta`).filter(name => name.endsWith('_snapshot.json')).sort().at(-1)
  const previous = JSON.parse(readFileSync(`${migrationsFolder}/meta/${last}`, 'utf8'))
  expect(await generateMigration(previous, generateDrizzleJson(schema, previous.id))).toEqual([])
})

test('Better Auth çekirdeği, e-posta OTP ve istek sınırının her alanı şemada var', () => {
  const required = getAuthTables({
    rateLimit: { enabled: true, storage: 'database' },
    plugins: [emailOTP({ sendVerificationOTP: async () => {} })],
  })
  expect(Object.keys(required).sort()).toEqual(['account', 'rateLimit', 'session', 'user', 'verification'])
  for (const [model, { fields }] of Object.entries(required)) {
    const columns = getTableColumns(schema[model as 'user' | 'session' | 'account' | 'verification' | 'rateLimit'])
    expect(Object.keys(columns).sort(), model).toEqual(['id', ...Object.keys(fields)].sort())
    for (const [name, field] of Object.entries(fields)) {
      const column = columns[name as keyof typeof columns] as { notNull: boolean; isUnique: boolean }
      expect({ name, notNull: column.notNull, unique: column.isUnique }).toEqual({ name, notNull: field.required !== false, unique: field.unique === true })
    }
  }
})

test('bütün zamanlar timestamptz', async () => {
  const { rows } = await db.app.execute(sql`select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type like 'timestamp without%'`)
  expect(rows).toEqual([])
})

describe('uygulama rolü', () => {
  test('yalnız veri yetkisi taşır, yönetici rolü denetimden geçemez', async () => {
    expect(await withClient(db.appConnection, inspectAppRole)).toEqual([])
    expect((await withClient(db.admin, inspectAppRole)).length).toBeGreaterThan(0)
  })

  test.each([
    ['tablo açma', 'create table kacak (id int)'],
    ['şema açma', 'create schema kacak'],
    ['sütun ekleme', 'alter table matches add column kacak int'],
    ['tablo silme', 'drop table profiles'],
    ['tablo boşaltma', 'truncate match_events'],
    ['olay değiştirme', "update match_events set payload = '{}'"],
    ['olay silme', 'delete from match_events'],
    ['makbuz değiştirme', 'update command_receipts set result_revision = 0'],
    ['koltuk değiştirme', "update match_players set seat = 'A'"],
    ['maç silme', 'delete from matches'],
    ['cüzdan silme', 'delete from wallets'],
    ['maç kazancı silme', 'delete from match_scores'],
    ['ürün değiştirme', "update owned_items set item_id = 'ejder'"],
    ['ürün silme', 'delete from owned_items'],
    ['günlük hediye değiştirme', 'update daily_claims set streak = 7'],
    ['günlük hediye silme', 'delete from daily_claims'],
    ['ikram değiştirme', 'update match_treats set slot = 0'],
    ['ikram silme', 'delete from match_treats'],
    ['söz silme', 'delete from match_says'],
    ['arkadaşlığın taraflarını değiştirme', "update friendships set sender_id = 'x'"],
    ['cihazı başka oturuma taşıma', "update push_devices set session_id = 'x'"],
    ['migration geçmişini okuma', 'select * from drizzle.__drizzle_migrations'],
  ])('%s reddedilir', async (_, statement) => {
    expect(await rejection(db.app.execute(sql.raw(statement)))).toBe('42501')
  })
})
