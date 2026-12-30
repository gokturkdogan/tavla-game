// Geçici yerel PostgreSQL. Kapı yalnız bu bilgisayara açıktır, parola her seferinde yenidir, veri iş bitince silinir.
// Önce Docker'daki 18 denenir. Docker çalışmıyorsa node_modules içindeki gömülü 17 açılır ve bu ekrana yazılır.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { APP_ROLE, applyMigrations, withClient } from './admin.ts'
import type { Connection } from '../../src/server/env.ts'

/** Neon ile aynı ana sürüm. */
const IMAGE = 'postgres:18-alpine'

let container = ''
let embedded: { bin: string; folder: string } | undefined
const remove = () => {
  if (container) execFileSync('docker', ['rm', '-f', container], { stdio: 'ignore' })
  container = ''
  if (!embedded) return
  const { bin, folder } = embedded
  embedded = undefined
  try {
    execFileSync(join(bin, 'pg_ctl'), ['-D', join(folder, 'data'), '-m', 'immediate', '-w', 'stop'], { stdio: 'ignore' })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** Sunucu, süreç hangi yolla biterse bitsin silinir. */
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
    const bin = embeddedBin()
    if (!bin) throw new Error('Docker kapsayıcısı başlatılamadı, gömülü PostgreSQL de bulunamadı. Docker açık mı?')
    return startEmbedded(bin, password)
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

/** pnpm deposunda bu işletim sistemine uyan `embedded-postgres` paketi varsa program klasörü. */
function embeddedBin(): string | undefined {
  const store = join(import.meta.dirname, '../../node_modules/.pnpm')
  const name = `${process.platform}-${process.arch}`
  const found = existsSync(store) ? readdirSync(store).find(folder => folder.startsWith(`@embedded-postgres+${name}@`)) : undefined
  const bin = found && join(store, found, 'node_modules/@embedded-postgres', name, 'native/bin')
  return bin && existsSync(join(bin, 'initdb')) ? bin : undefined
}

async function startEmbedded(bin: string, password: string): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), 'sedef-pg-'))
  const data = join(folder, 'data')
  const secret = join(folder, 'pw')
  try {
    writeFileSync(secret, password, { mode: 0o600 })
    execFileSync(join(bin, 'initdb'), [
      '-D', data, '-U', 'postgres', '-A', 'scram-sha-256', '--pwfile=' + secret, '-E', 'UTF8', '--locale=C.UTF-8', '--locale-provider=builtin',
    ], { stdio: 'ignore' })
    const port = await freePort()
    execFileSync(join(bin, 'pg_ctl'), [
      '-D', data, '-w', '-l', join(folder, 'log'), '-o',
      `-c listen_addresses=127.0.0.1 -p ${port} -c unix_socket_directories='' -c fsync=off -c max_connections=200`, 'start',
    ], { stdio: 'ignore' })
    embedded = { bin, folder }
    console.log("UYARI · Docker çalışmıyor, gömülü PostgreSQL 17 kullanılıyor. Neon'daki sürüm 18")
    return `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`
  } catch {
    rmSync(folder, { recursive: true, force: true })
    throw new Error('Gömülü PostgreSQL açılamadı')
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().on('error', reject).listen(0, '127.0.0.1', () => {
      const address = server.address()
      server.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('Boş kapı bulunamadı'))))
    })
  })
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
