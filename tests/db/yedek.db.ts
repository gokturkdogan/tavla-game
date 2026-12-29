import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { drizzle } from 'drizzle-orm/node-postgres'
import { describe, expect, inject, test } from 'vitest'
import { legalTurns } from '@/game'
import type { MatchEvent } from '@/play/match-view'
import { openPool, transact, type Database } from '@/server/db/client'
import * as schema from '@/server/db/schema'
import type { Connection } from '@/server/env'
import { createMatch, lockMatch, recordEvents, replayMatch } from '@/server/match/store'
import { inspect, inspectAppRole, withClient } from '../../scripts/db/admin.ts'
import { seeded } from '../game/yardimci'
import { addUser, createDatabase, rejection, testDatabase } from './ortam'

const run = promisify(execFile)
const { admin, app } = inject('server')
const local = admin.host === '127.0.0.1'
const opening: MatchEvent = { type: 'opening', dice: { A: 6, B: 1 } }

const docker = (...args: string[]) => execFileSync('docker', args, { encoding: 'utf8' }).trim()
/** PostgreSQL araçları bu bilgisayarda aranmaz, koşunun kendi kapsayıcısındakiler kullanılır. */
const container = () => docker('ps', '--quiet', '--filter', 'label=sedef=test-db').split('\n')
  .find(id => docker('port', id, '5432/tcp').endsWith(`:${admin.port}`))!

/** Yedek alır ve boş bir veritabanına döner. Yedek dosyası kapsayıcının belleğinde kalır ve silinir. */
async function backup(source: Connection): Promise<Connection> {
  const target = await createDatabase({ empty: true })
  const [box, file] = [container(), `/tmp/${target.database}.yedek`]
  const tool = (...args: string[]) => run('docker', ['exec', box, ...args])
  await tool('pg_dump', '--username=postgres', '--format=custom', `--file=${file}`, source.database!)
  try {
    await tool('pg_restore', '--username=postgres', '--exit-on-error', '--single-transaction', `--dbname=${target.database}`, file)
  } finally {
    await tool('rm', file)
  }
  return target
}

const contents = (connection: Connection) => withClient(connection, async client => {
  const { rows: tables } = await client.query<{ name: string }>(`select schemaname || '.' || tablename as name from pg_tables where schemaname in ('public', 'drizzle') order by 1`)
  const sums: Record<string, string> = {}
  for (const { name } of tables) {
    const { rows: [row] } = await client.query<{ sum: string }>(`select count(*) || ' ' || coalesce(md5(string_agg(t::text, '|' order by t::text)), '') as sum from ${name} t`)
    sums[name] = row!.sum
  }
  return sums
})

/** Uygulamanın sınırlı rolüyle açılır. */
async function asApp<T>(connection: Connection, work: (database: Database) => Promise<T>): Promise<T> {
  const pool = openPool({ ...connection, ...app })
  try {
    return await work(drizzle({ client: pool, schema }))
  } finally {
    await pool.end()
  }
}

const random = seeded(15)
const step = (database: Database, id: string) => transact(database, async tx => {
  const match = (await lockMatch(tx, id))!
  const { state } = match
  if (state.phase === 'over') return match
  const event: MatchEvent = state.phase === 'opening' ? opening
    : state.phase === 'roll' ? { type: 'roll', player: state.player, dice: random.dice() }
      : { type: 'turn', player: state.player, steps: random.pick(legalTurns(state.board, state.player, state.dice)) }
  return recordEvents(tx, match, [event], new Date())
})

describe.skipIf(!local)('yedekten dönüş', () => {
  const db = testDatabase()
  const newMatch = async () => {
    const seats = { A: await addUser(db.app), B: await addUser(db.app) }
    return { id: await transact(db.app, tx => createMatch(tx, seats)), seats }
  }

  test('dönülen veritabanı aynıdır, kısıtları ve sınırlı rolü korur, maç kaldığı yerden sürer', async () => {
    const [running, finished] = [await newMatch(), await newMatch()]
    for (let i = 0; i < 9; i++) await step(db.app, running.id)
    while ((await step(db.app, finished.id)).state.phase !== 'over');

    const target = await backup(db.admin)
    const [before, after] = [await contents(db.admin), await contents(target)]
    expect(after).toEqual(before)
    expect(Number(after['public.match_events']!.split(' ')[0])).toBeGreaterThan(50)
    expect(await withClient(target, inspect)).toMatchObject({ pending: 0, problems: [] })
    expect(await withClient({ ...target, ...app }, inspectAppRole)).toEqual([])

    await asApp(target, async database => {
      const { revision } = await step(database, running.id)
      expect((await step(database, running.id)).revision).toBe(revision + 1)
      // Oyuncu süren maçı dururken ikinci maça oturamaz, geçmiş olay da değiştirilemez.
      expect(await rejection(transact(database, tx => createMatch(tx, running.seats)))).toMatch(/^23505 /)
      expect(await rejection(database.update(schema.matchEvents).set({ revision: 999 }))).toBe('42501')
    })
    expect(await contents(db.admin)).toEqual(before)
  })

  test('oyun sürerken alınan yedekte her maç kendi olaylarıyla tutarlıdır', async () => {
    const matches = await Promise.all(Array.from({ length: 4 }, newMatch))
    let writing = true
    const players = matches.map(async ({ id }) => { while (writing) await step(db.app, id) })
    const target = await backup(db.admin).finally(() => { writing = false })
    await Promise.all(players)

    await asApp(target, async database => {
      for (const { id } of matches) {
        const [saved, replayed] = await transact(database, async tx => [await lockMatch(tx, id), await replayMatch(tx, id)])
        expect(replayed.state).toEqual(saved!.state)
      }
    })
  })
})
