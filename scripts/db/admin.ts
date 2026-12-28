// Yönetim bağlantısının ortak işleri. Uygulama paketine girmez.
// Çıktıda host, kullanıcı, parola ve sorgu değeri bulunmaz.
import { fileURLToPath } from 'node:url'
import { getTableName, is } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { PgTable } from 'drizzle-orm/pg-core'
import { Client } from 'pg'
import { databaseErrorOf } from '../../src/server/db/errors.ts'
import * as schema from '../../src/server/db/schema/index.ts'
import { EnvError, type Connection } from '../../src/server/env.ts'

export const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))
export const APP_ROLE = 'sedef_uygulama'

const HISTORY = 'drizzle.__drizzle_migrations'
const knownTables = new Set(Object.values(schema).flatMap(item => (is(item, PgTable) ? ['public.' + getTableName(item)] : [])))
/** Yazıldıktan sonra değişmeyen tablolar. Uygulama rolünde güncelleme ve silme yetkisi bulunmaz. */
const appendOnly = ['match_players', 'match_events', 'command_receipts']

export type Inspection = {
  readonly serverVersion: number
  readonly tables: readonly string[]
  readonly unknown: readonly string[]
  readonly applied: number
  readonly pending: number
  /** Boş değilse bu hedefe yazılmaz. */
  readonly problems: readonly string[]
}

/** İşin sonunda bağlantı her durumda kapanır. */
export async function withClient<T>(connection: Connection, work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ ...connection, connectionTimeoutMillis: 15_000 })
  client.on('error', () => {})
  try {
    await client.connect()
    return await work(client)
  } finally {
    await client.end().catch(() => {})
  }
}

/** Şemayı ve migration geçmişini salt okunur işlemde inceler, hiçbir şey yazmaz. */
export function inspect(client: Client): Promise<Inspection> {
  return readOnly(client, async () => {
    const version = await client.query<{ version: number }>(`select current_setting('server_version_num')::int / 10000 as version`)
    const objects = await client.query<{ name: string; kind: string }>(`
      select n.nspname || '.' || c.relname as name, c.relkind::text as kind
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p', 'v', 'm', 'f')
        and n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\\_%'
        and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
      order by 1`)
    const names = objects.rows.map(row => row.name)
    const tables = names.filter(name => knownTables.has(name))
    const unknown = names.filter(name => !knownTables.has(name) && name !== HISTORY)

    const local = readMigrationFiles({ migrationsFolder })
    const history = names.includes(HISTORY)
      ? (await client.query<{ hash: string }>(`select hash from ${HISTORY} order by created_at, id`)).rows
      : []
    const matching = history.length <= local.length && history.every((row, index) => row.hash === local[index]?.hash)

    const problems = [
      ...(unknown.length > 0 ? ['Bu projeye ait olmayan nesneler var: ' + unknown.join(', ')] : []),
      ...(matching ? [] : ['Uygulanmış migration geçmişi depodaki SQL dosyalarıyla uyuşmuyor']),
      ...(history.length === 0 && tables.length > 0 ? ['Tablolar var ama migration geçmişi yok'] : []),
      ...(matching && history.length === local.length && tables.length !== knownTables.size ? ['Migration tamam görünüyor ama eksik tablo var'] : []),
    ]
    return { serverVersion: version.rows[0]?.version ?? 0, tables, unknown, applied: history.length, pending: Math.max(0, local.length - history.length), problems }
  })
}

/** Uygulama bağlantısının fazla veya eksik yetkisini listeler. */
export function inspectAppRole(client: Client): Promise<string[]> {
  return readOnly(client, async () => {
    const { rows: [role] } = await client.query<Record<'elevated' | 'neon' | 'ddl' | 'owner' | 'member', boolean>>(`
      select r.rolsuper or r.rolcreaterole or r.rolcreatedb or r.rolbypassrls or r.rolreplication as elevated,
        exists (select 1 from pg_roles where rolname = 'neon_superuser' and pg_has_role(current_user, oid, 'member')) as neon,
        has_schema_privilege('public', 'create') or has_database_privilege(current_database(), 'create') as ddl,
        exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname in ('public', 'drizzle') and pg_has_role(current_user, c.relowner, 'member')) as owner,
        exists (select 1 from pg_roles where rolname = '${APP_ROLE}' and pg_has_role(current_user, oid, 'member')) as member
      from pg_roles r where r.rolname = current_user`)
    if (!role) return ['Rol bilgisi okunamadı']
    const { rows: writable } = await client.query<{ name: string }>(`
      select c.relname as name from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relname = any($1) and has_table_privilege(c.oid, 'update, delete')
      order by 1`, [appendOnly])
    return [
      ...(role.elevated ? ['Rolün yönetici özellikleri var'] : []),
      ...(role.neon ? ['Rol neon_superuser üyesi. Neon Console yerine SQL ile açılmalı'] : []),
      ...(role.ddl ? ['Rol şema değiştirebiliyor'] : []),
      ...(role.owner ? ['Rol tabloların sahibi'] : []),
      ...(role.member ? [] : [`Rol ${APP_ROLE} üyesi değil`]),
      ...(writable.length > 0 ? ['Yalnız eklenebilir tablolar değiştirilebiliyor: ' + writable.map(row => row.name).join(', ')] : []),
    ]
  })
}

/** Hedef beklenen durumda değilse hiçbir şey yazmaz. Bekleyen migration'ların tamamı tek işlemde uygulanır. */
export async function applyMigrations(client: Client): Promise<{ readonly before: Inspection; readonly after: Inspection }> {
  // İki migration aynı anda çalışamaz. Kilit bağlantı kapanınca kendiliğinden bırakılır.
  const { rows: [lock] } = await client.query<{ taken: boolean }>(`select pg_try_advisory_lock(hashtext('sedef-migration')) as taken`)
  if (!lock?.taken) throw new AdminError('Başka bir migration sürüyor')
  const before = await inspect(client)
  if (before.problems.length > 0) throw new AdminError(before.problems.join('\n'))
  if (before.pending > 0) await migrate(drizzle({ client }), { migrationsFolder })
  const after = await inspect(client)
  if (after.problems.length > 0 || after.pending > 0) throw new AdminError(['Migration sonrası denetim geçmedi', ...after.problems].join('\n'))
  return { before, after }
}

/** Mesajı ekrana yazılabilecek hata. */
export class AdminError extends Error {
  override name = 'AdminError'
}

/** `pg` bu bağlantı hatalarına kod vermez. Metinleri sabittir, adres içermez. */
const uncoded = new Map([
  ['timeout expired', 'Bağlantı zaman aşımına uğradı'],
  ['Connection terminated due to connection timeout', 'Bağlantı zaman aşımına uğradı'],
  ['Connection terminated unexpectedly', 'Sunucu bağlantıyı kapattı'],
  ['The server does not support SSL connections', 'Sunucu TLS desteklemiyor'],
])

/** Bilinmeyen hatanın mesajı host veya sorgu içerebildiği için yalnız kodu yazılır. */
export function describe(error: unknown): string {
  if (error instanceof AdminError || error instanceof EnvError) return error.message
  const found = databaseErrorOf(error)
  if (!found) return (error instanceof Error && uncoded.get(error.message)) || 'Beklenmeyen hata (' + (error instanceof Error ? error.name : typeof error) + ')'
  const hint = found.code === '28P01' ? ' · kullanıcı veya parola kabul edilmedi' : /^E[A-Z]+$/.test(found.code) ? ' · sunucuya ulaşılamadı' : ''
  return 'Veritabanı hatası ' + found.code + (found.constraint ? ' · ' + found.constraint : '') + hint
}

async function readOnly<T>(client: Client, work: () => Promise<T>): Promise<T> {
  await client.query('begin transaction read only')
  try {
    return await work()
  } finally {
    await client.query('rollback')
  }
}
