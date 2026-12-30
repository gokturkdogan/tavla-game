import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { createServer, type AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import type { Connection } from '@/server/env'
import { AdminError, applyMigrations, inspect, withClient } from '../../scripts/db/admin.ts'
import { addUser, createDatabase, testDatabase } from './ortam'

const db = testDatabase()
const root = fileURLToPath(new URL('../..', import.meta.url))
const query = (connection: Connection, text: string) => withClient(connection, client => client.query(text))
const url = ({ user, password, host, port, database }: Connection) => `postgresql://${user}:${password}@${host}:${port}/${database}`
/** Neon'da çalışma adresi havuzlu olmak zorundadır, yerelde fark etmez. */
const pooledUrl = (connection: Connection) => url({ ...connection, host: connection.host.replace(/^([^.]+)(?=\..*neon\.tech$)/, '$1-pooler') })

/** Betikleri gerçek komut satırıyla, yalnız verilen anahtarlarla çalıştırır. `.env.local` okunmaz. */
const cli = (script: string, args: string[], env: Record<string, string>) => new Promise<{ code: number; output: string }>(resolve => {
  execFile(process.execPath, ['--conditions=react-server', `scripts/db/${script}.ts`, ...args], { cwd: root, env: { PATH: process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv }, (error, stdout, stderr) =>
    resolve({ code: typeof error?.code === 'number' ? error.code : error ? 1 : 0, output: stdout + stderr }))
})

describe('yazma öncesi denetim', () => {
  test('boş veritabanı temizdir ve denetim iz bırakmaz', async () => {
    const empty = await createDatabase({ empty: true })
    const first = await withClient(empty, inspect)
    expect(first).toMatchObject({ tables: [], unknown: [], applied: 0, problems: [] })
    expect(first.pending).toBeGreaterThan(0)
    expect(await withClient(empty, inspect)).toEqual(first)
  })

  test('tanınmayan nesne varsa hiçbir şey yazılmaz', async () => {
    const other = await createDatabase({ empty: true })
    await query(other, 'create schema baska; create table baska.musteriler (id int); create view public.rapor as select 1 as x')
    await expect(withClient(other, applyMigrations)).rejects.toThrow('baska.musteriler, public.rapor')
    expect((await withClient(other, inspect)).applied).toBe(0)
  })

  test('geçmişi değişmiş veya eksik tablolu hedefe yazılmaz', async () => {
    const tampered = await createDatabase()
    await query(tampered, `update drizzle.__drizzle_migrations set hash = 'x' where id = 1`)
    await expect(withClient(tampered, applyMigrations)).rejects.toThrow(AdminError)
    const missing = await createDatabase()
    await query(missing, 'drop table rematch_votes')
    await expect(withClient(missing, applyMigrations)).rejects.toThrow('eksik tablo')
    const orphan = await createDatabase()
    await query(orphan, 'drop schema drizzle cascade')
    await expect(withClient(orphan, applyMigrations)).rejects.toThrow('geçmişi yok')
  })

  test('aynı anda iki migration çalışmaz', async () => {
    const empty = await createDatabase({ empty: true })
    await withClient(empty, async client => {
      await client.query(`select pg_advisory_lock(hashtext('sedef-migration'))`)
      await expect(withClient(empty, applyMigrations)).rejects.toThrow('sürüyor')
    })
  })
})

describe('komut satırı', () => {
  test('hazır kurulumda denetim geçer ve bağlantı bilgisi yazmaz', async () => {
    const { code, output } = await cli('preflight', [], {
      DATABASE_URL: pooledUrl(db.appConnection), DATABASE_URL_DIRECT: url(db.admin), TEST_DATABASE_URL: url(await createDatabase({ empty: true })),
    })
    expect(output).toContain('match_events')
    expect(code, output).toBe(0)
    for (const secret of [db.appConnection.password, db.admin.password, db.admin.host, db.appConnection.user, db.admin.database]) expect(output).not.toContain(secret)
  })

  test('yönetici rolüyle çalışma ve canlıyı gösteren test adresi hatadır', async () => {
    const { code, output } = await cli('preflight', [], { DATABASE_URL: pooledUrl(db.admin), DATABASE_URL_DIRECT: url(db.admin), TEST_DATABASE_URL: url(db.admin) })
    expect(code).toBe(1)
    expect(output).toContain('TEST_DATABASE_URL canlı veritabanını gösteriyor')
    expect(output).toContain('Rol şema değiştirebiliyor')
  })

  test('yanlış parola ve ulaşılamayan sunucu yalnız kodla bildirilir', async () => {
    const wrong = { ...db.admin, password: 'yanlis-parola' }
    const { code, output } = await cli('preflight', [], { DATABASE_URL_DIRECT: url(wrong), TEST_DATABASE_URL: 'postgresql://rol:cok-gizli@ulasilamaz.invalid/veri' })
    expect(code).toBe(1)
    expect(output).toContain('28P01')
    expect(output).toContain('sunucuya ulaşılamadı')
    expect(output).toContain('DATABASE_URL\n  ! tanımlı değil')
    for (const secret of ['yanlis-parola', 'cok-gizli', 'ulasilamaz', db.admin.host]) expect(output).not.toContain(secret)
  })

  test('PostgreSQL olmayan veya bağlantıyı kapatan sunucu anlaşılır bildirilir', async () => {
    const server = createServer(socket => socket.once('data', () => socket.end())).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const { port } = server.address() as AddressInfo
    const { code, output } = await cli('migrate', ['canli'], { DATABASE_URL_DIRECT: `postgresql://rol:cok-gizli@127.0.0.1:${port}/veri` })
    server.close()
    expect([code, output]).toEqual([1, 'HATA · canli · Sunucu bağlantıyı kapattı\n'])
  })

  test('migration hedefi açıkça yazılmadan çalışmaz, test adresi canlıyı gösteremez', async () => {
    expect((await cli('migrate', [], { DATABASE_URL_DIRECT: url(db.admin) })).code).toBe(2)
    const { code, output } = await cli('migrate', ['test'], { DATABASE_URL: pooledUrl(db.appConnection), TEST_DATABASE_URL: url(db.admin) })
    expect([code, output]).toEqual([1, 'HATA · test · TEST_DATABASE_URL canlı veritabanını gösteriyor\n'])
    const empty = await createDatabase({ empty: true })
    expect((await cli('migrate', ['canli'], { DATABASE_URL_DIRECT: url(empty) })).output).toMatch(/^OK · canli · \d+ migration uygulandı/)
    expect((await cli('migrate', ['canli'], { DATABASE_URL_DIRECT: url(empty) })).output).toMatch(/^OK · canli · 0 migration uygulandı/)
  })
})

describe('altın verme betiği', () => {
  const gold = async (id: string) => (await query(db.admin, `select gold from wallets where user_id = '${id}'`)).rows.map(row => (row as { gold: number }).gold)
  const altin = (...args: string[]) => cli('altin', args, { DATABASE_URL: url(db.appConnection) })

  test('önce yalnız okur, gösterilen bakiyeyle bir kez yazar', async () => {
    const id = await addUser(db.app)
    const email = `${id}@example.test`

    const look = await altin(email.toUpperCase(), '500')
    expect(look).toMatchObject({ code: 0, output: expect.stringContaining('--yaz 0') })
    expect(await gold(id)).toEqual([])

    expect(await altin(email, '500', '--yaz', '0')).toMatchObject({ code: 0, output: expect.stringContaining('sonra 500') })
    expect(await gold(id)).toEqual([500])

    // Aynı komutun yinelenmesi ikinci kez eklemez.
    expect(await altin(email, '500', '--yaz', '0')).toMatchObject({ code: 1, output: expect.stringContaining('Bakiye değişmiş') })
    expect(await gold(id)).toEqual([500])
    expect(await altin(email, '250', '--yaz', '500')).toMatchObject({ code: 0 })
    expect(await gold(id)).toEqual([750])
  })

  test('cüzdanı olmayana yanlış bakiyeyle yazmaz', async () => {
    const id = await addUser(db.app)
    expect(await altin(`${id}@example.test`, '10', '--yaz', '40')).toMatchObject({ code: 1 })
    expect(await gold(id)).toEqual([])
  })

  test('bilinmeyen adresi ve geçersiz miktarı reddeder, adresi yazmaz', async () => {
    const unknown = await altin('yok@example.test', '10')
    expect(unknown.code).toBe(1)
    expect(unknown.output).not.toContain('yok@example.test')
    for (const args of [[], ['adres'], ['a@example.test', '0'], ['a@example.test', '-5'], ['a@example.test', '1.5'], ['a@example.test', '10', '--yaz'], ['a@example.test', '10', '--sil', '0']]) {
      expect((await altin(...args)).code).toBe(2)
    }
  })
})
