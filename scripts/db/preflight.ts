// Salt okunur denetim. Tanımlı her bağlantıyı dener, hiçbir şey yazmaz.
// Kullanım: pnpm db:preflight
import { readConnection, sameTarget, type Connection, type ConnectionName } from '../../src/server/env.ts'
import { describe, inspect, inspectAppRole, withClient } from './admin.ts'

const names = ['DATABASE_URL', 'DATABASE_URL_DIRECT', 'TEST_DATABASE_URL'] as const satisfies readonly ConnectionName[]
const found: Partial<Record<ConnectionName, Connection>> = {}
let failed = false

const report = (name: string, problems: readonly string[], facts: readonly string[] = []) => {
  if (problems.length > 0) failed = true
  console.log([`${problems.length > 0 ? 'HATA' : 'OK'} · ${name}`, ...facts, ...problems.map(problem => '! ' + problem)].join('\n  '))
}

/** Adresin yalnız bölge parçası, sunucu adı yazılmaz. Vercel fonksiyonu bu bölgeye yakın seçilir (docs/DEPLOY.md). */
const regionOf = ({ host }: Connection) => /\.([a-z]{2}(?:-[a-z]+)+-\d)\.(?:aws|azure)\.neon\.tech$/.exec(host)?.[1]

for (const name of names) {
  try {
    found[name] = readConnection(name)
  } catch (error) {
    report(name, [describe(error).replace(name + ' · ', '')])
  }
}

const { DATABASE_URL: app, DATABASE_URL_DIRECT: direct, TEST_DATABASE_URL: test } = found
const targets = [
  ...(app && direct && !sameTarget(app, direct) ? ['DATABASE_URL ve DATABASE_URL_DIRECT farklı veritabanlarına gidiyor'] : []),
  ...(test && [app, direct].some(live => live && sameTarget(live, test)) ? ['TEST_DATABASE_URL canlı veritabanını gösteriyor'] : []),
]
if (targets.length > 0) report('Hedefler', targets)

for (const name of names) {
  const connection = found[name]
  if (!connection) continue
  try {
    await withClient(connection, async client => {
      const roleProblems = name === 'DATABASE_URL' ? await inspectAppRole(client) : []
      const region = regionOf(connection)
      const facts = [connection.ssl ? 'TLS doğrulandı' : 'yerel bağlantı, TLS yok', ...(region ? ['bölge: ' + region] : [])]
      if (name === 'DATABASE_URL') {
        // Uygulama rolü migration geçmişini okuyamaz, şema denetimi doğrudan bağlantıyla yapılır.
        report(name, roleProblems, [...facts, roleProblems.length === 0 ? 'yetki yalnız veri erişimi' : 'yetki sorunlu'])
        return
      }
      const { serverVersion, tables, applied, pending, problems } = await inspect(client)
      report(name, problems, [
        `PostgreSQL ${serverVersion}`, ...facts,
        'tablolar: ' + (tables.length > 0 ? tables.map(table => table.replace('public.', '')).join(', ') : 'yok'),
        `migration: ${applied} uygulanmış, ${pending} bekliyor`,
      ])
    })
  } catch (error) {
    report(name, [describe(error)])
  }
}
process.exitCode = failed ? 1 : 0
