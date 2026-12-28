import { randomBytes } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import { afterAll, beforeAll, inject } from 'vitest'
import { databaseErrorOf } from '@/server/db/errors'
import { openPool, type Database } from '@/server/db/client'
import * as schema from '@/server/db/schema'
import type { Connection } from '@/server/env'
import { withClient } from '../../scripts/db/admin.ts'

/** Şablondan veya boştan yeni bir veritabanı açar. Koşu sonunda kurulum hepsini siler. */
export async function createDatabase({ empty = false } = {}): Promise<Connection> {
  const { admin, prefix } = inject('server')
  const database = `${prefix}_${randomBytes(4).toString('hex')}`
  await withClient(admin, client => client.query(`create database "${database}"${empty ? '' : ` template "${prefix}_sablon"`}`))
  return { ...admin, database }
}

export type TestDatabase = { app: Database; admin: Connection; appConnection: Connection }

/** `app` uygulamanın gerçek havuzuyla ve sınırlı rolüyle bağlanır. */
export function testDatabase(): TestDatabase {
  const test = {} as TestDatabase
  let close = async () => {}
  beforeAll(async () => {
    test.admin = await createDatabase()
    test.appConnection = { ...test.admin, ...inject('server').app }
    const pool = openPool(test.appConnection)
    test.app = drizzle({ client: pool, schema })
    close = () => pool.end()
  })
  afterAll(() => close())
  return test
}

let count = 0
export async function addUser(app: Database): Promise<string> {
  const id = `kullanici-${++count}`
  await app.insert(schema.user).values({ id, name: '', email: `${id}@example.test` })
  return id
}

/** Beklenen hatayı `kod kısıt` olarak döndürür. İşlem başarılı olursa test kalır. */
export async function rejection(work: Promise<unknown>): Promise<string> {
  try {
    await work
  } catch (error) {
    const found = databaseErrorOf(error)
    if (!found) throw error
    return [found.code, found.constraint].filter(Boolean).join(' ')
  }
  throw new Error('İşlem reddedilmedi')
}
