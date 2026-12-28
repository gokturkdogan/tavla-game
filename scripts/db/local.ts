// Geçici yerel PostgreSQL. Veri bellekte durur, kapı yalnız bu bilgisayara açıktır, parola her seferinde yenidir.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { APP_ROLE, applyMigrations, withClient } from './admin.ts'
import type { Connection } from '../../src/server/env.ts'

/** Neon ile aynı ana sürüm. */
const IMAGE = 'postgres:18-alpine'

let container = ''
const remove = () => {
  if (container) execFileSync('docker', ['rm', '-f', container], { stdio: 'ignore' })
  container = ''
}

/** Kapsayıcı süreç hangi yolla biterse bitsin silinir. */
export async function startLocal(): Promise<string> {
  process.on('exit', remove)
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit(130))
  const password = randomBytes(18).toString('hex')
  try {
    container = execFileSync('docker', [
      'run', '--rm', '--detach', '--label', 'sedef=test-db', '--publish', '127.0.0.1::5432', '--tmpfs', '/var/lib/postgresql',
      '--env', 'POSTGRES_PASSWORD', IMAGE, '-c', 'fsync=off', '-c', 'max_connections=200',
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, POSTGRES_PASSWORD: password } }).trim()
  } catch {
    throw new Error('Docker kapsayıcısı başlatılamadı. Docker açık mı?')
  }
  const port = execFileSync('docker', ['port', container, '5432/tcp'], { encoding: 'utf8' }).trim().split(':').at(-1)
  // İlk kurulum sırasında sunucu yalnız soketten dinler, TCP yanıtı kurulumun bittiğini gösterir.
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      execFileSync('docker', ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], { stdio: 'ignore' })
      return `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`
    } catch {
      await sleep(250)
    }
  }
  throw new Error('PostgreSQL kapsayıcısı 30 saniyede hazır olmadı')
}

/** Şemayı kurar, uygulamanın sınırlı rolünü açar ve onun adresini döndürür. */
export async function prepareApp(admin: Connection): Promise<string> {
  const password = randomBytes(18).toString('hex')
  await withClient(admin, async client => {
    await applyMigrations(client)
    await client.query(`create role sedef_app login password '${password}' in role "${APP_ROLE}"`)
  })
  return `postgresql://sedef_app:${password}@${admin.host}:${admin.port}/${admin.database}`
}
