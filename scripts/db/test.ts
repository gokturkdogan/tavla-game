// Veritabanı testleri. Her koşu kendi veritabanlarını açar ve siler, var olan veritabanına dokunmaz.
// Kullanım: node scripts/db/test.ts yerel | neon
// yerel · Geçici bir PostgreSQL 18 kapsayıcısı, Neon ile aynı ana sürüm (Docker). neon · TEST_DATABASE_URL.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'

const IMAGE = 'postgres:18-alpine'
const target = process.argv[2]
if (target !== 'yerel' && target !== 'neon') {
  console.error('Kullanım · node scripts/db/test.ts yerel | neon')
  process.exit(2)
}

let container = ''
const removeContainer = () => {
  if (container) execFileSync('docker', ['rm', '-f', container], { stdio: 'ignore' })
  container = ''
}
process.on('exit', removeContainer)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit(130))

try {
  const url = target === 'yerel' ? await startLocal() : await neonUrl()
  process.exitCode = await run(url)
} catch (error) {
  console.error('HATA · ' + (error instanceof Error ? error.message : 'bilinmeyen hata'))
  process.exitCode = 1
}

function run(url: string): Promise<number> {
  const child = spawn('vitest', ['run', '--config', 'vitest.db.config.ts'], { stdio: 'inherit', env: { ...process.env, SEDEF_DB_TEST_URL: url } })
  return new Promise((resolve, reject) => child.on('error', reject).on('close', code => resolve(code ?? 1)))
}

/** Veri bellekte durur, kapı yalnız bu bilgisayara açıktır, parola her koşuda yenidir. */
async function startLocal(): Promise<string> {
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

async function neonUrl(): Promise<string> {
  const { readConnection, sameTarget } = await import('../../src/server/env.ts')
  const connection = readConnection('TEST_DATABASE_URL')
  for (const name of ['DATABASE_URL', 'DATABASE_URL_DIRECT'] as const) {
    // Aynı sunucudaki başka bir veritabanı da yeterince ayrı değildir, roller sunucu genelindedir.
    if (process.env[name] && sameTarget({ ...connection, database: '' }, { ...readConnection(name), database: '' })) {
      throw new Error('TEST_DATABASE_URL canlı sunucuyu gösteriyor. Neon üzerinde ayrı bir dal kullan')
    }
  }
  return process.env.TEST_DATABASE_URL ?? ''
}
