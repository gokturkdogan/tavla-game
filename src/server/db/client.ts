import 'server-only'
import { attachDatabasePool } from '@vercel/functions'
import { sql } from 'drizzle-orm'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { readRuntimeConnection, type Connection } from '@/server/env'
import { databaseErrorOf } from './errors'
import * as schema from './schema'

export type Database = NodePgDatabase<typeof schema>
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

export function openPool(connection: Connection): Pool {
  // Zaman sınırları başlangıç parametresi olarak verilmez, Neon havuzu onları reddeder. `transact` içinde ayarlanır.
  const pool = new Pool({ ...connection, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 })
  pool.on('error', error => console.error('Boşta duran veritabanı bağlantısı koptu', databaseErrorOf(error)?.code ?? 'bilinmiyor'))
  return pool
}

const shared = globalThis as typeof globalThis & { sedefDatabase?: Database }

/** Bağlantı ilk kullanımda açılır, derleme sırasında ortam değişkeni gerekmez. */
export function getDatabase(): Database {
  if (!shared.sedefDatabase) {
    const pool = openPool(readRuntimeConnection())
    // Vercel örneği dondurmadan önce boştaki bağlantıları kapatır.
    attachDatabasePool(pool)
    shared.sedefDatabase = drizzle({ client: pool, schema })
  }
  return shared.sedefDatabase
}

/** Çok adımlı her yazma buradan geçer. Hata tüm yazmayı geri alır, takılan kilit süresiz beklenmez. */
export function transact<T>(database: Database, work: (tx: Transaction) => Promise<T>): Promise<T> {
  return database.transaction(async tx => {
    await tx.execute(sql`select set_config('lock_timeout', '5s', true), set_config('statement_timeout', '10s', true), set_config('idle_in_transaction_session_timeout', '15s', true)`)
    return work(tx)
  })
}
