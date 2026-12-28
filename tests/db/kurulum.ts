import { randomBytes } from 'node:crypto'
import type { TestProject } from 'vitest/node'
import { APP_ROLE, applyMigrations, withClient } from '../../scripts/db/admin.ts'
import { readConnection, type Connection } from '../../src/server/env.ts'

export type TestServer = { readonly admin: Connection; readonly app: Pick<Connection, 'user' | 'password'>; readonly prefix: string }

declare module 'vitest' {
  interface ProvidedContext {
    server: TestServer
    migrationRuns: readonly { readonly pending: number; readonly applied: number }[]
  }
}

/** Bir kez şablon veritabanı kurar, migration'ı iki kez dener. Dosyalar şablonun kopyasında çalışır. */
export default async function setup(project: TestProject) {
  const admin = readConnection('TEST_DATABASE_URL', { TEST_DATABASE_URL: process.env.SEDEF_DB_TEST_URL })
  const prefix = 'sedef_test_' + randomBytes(5).toString('hex')
  const app = { user: prefix + '_rol', password: randomBytes(24).toString('hex') }
  const template = prefix + '_sablon'

  const teardown = () => withClient(admin, async client => {
    // Yalnız bu koşunun rastgele önekiyle açılanlar silinir.
    const { rows } = await client.query<{ name: string }>('select datname as name from pg_database where starts_with(datname, $1)', [prefix])
    for (const { name } of rows) await client.query(`drop database "${name}" with (force)`)
    await client.query(`drop role if exists "${app.user}"`)
  })

  try {
    await withClient(admin, client => client.query(`create database "${template}"`))
    const migrationRuns = []
    for (let run = 0; run < 2; run++) {
      const { before, after } = await withClient({ ...admin, database: template }, applyMigrations)
      migrationRuns.push({ pending: before.pending, applied: after.applied })
    }
    await withClient(admin, client => client.query(`create role "${app.user}" login password '${app.password}' in role "${APP_ROLE}"`))
    project.provide('server', { admin, app, prefix })
    project.provide('migrationRuns', migrationRuns)
  } catch (error) {
    await teardown()
    throw error
  }
  return teardown
}
