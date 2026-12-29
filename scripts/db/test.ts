// Veritabanı isteyen komutlar. Her koşu kendi veritabanını açar ve siler, var olana dokunmaz.
// Kullanım: node --conditions=react-server scripts/db/test.ts yerel | neon | e2e | olcum | tanitim | dev
// yerel · Docker'da geçici PostgreSQL ile vitest. neon · Aynı testler, TEST_DATABASE_URL üzerinde.
// e2e · Üretim derlemesi ve geçici veritabanı ile Playwright. olcum · Aynı ortamda aktarım, kare ve gecikme sayıları.
// tanitim · Aynı ortamda README'nin hareketli görselleri, docs/media/ altına.
// dev · Geçici veritabanı ile next dev.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readConnection, sameTarget } from '../../src/server/env.ts'
import { describe } from './admin.ts'
import { prepareApp, startLocal } from './local.ts'

const [target, ...rest] = process.argv.slice(2)

const jobs: Record<string, () => Promise<number>> = {
  yerel: async () => vitest(await startLocal()),
  neon: async () => vitest(separateServer()),
  // Testler maçı sunucu işleviyle açar, bu yüzden Playwright süreci de sunucu koşuluyla çalışır.
  e2e: () => playwright('playwright.db.config.ts'),
  olcum: () => playwright('playwright.olcum.config.ts'),
  tanitim: () => playwright('playwright.tanitim.config.ts'),
  dev: async () => run('next', ['dev', ...rest], await appEnv()),
}

const job = target && Object.hasOwn(jobs, target) ? jobs[target] : undefined
if (!job) {
  console.error('Kullanım · node --conditions=react-server scripts/db/test.ts yerel | neon | e2e | olcum | tanitim | dev')
  process.exit(2)
}
try {
  process.exitCode = await job()
} catch (error) {
  const text = describe(error)
  console.error('HATA · ' + (text.startsWith('Beklenmeyen') && error instanceof Error ? error.message : text))
  process.exitCode = 1
}

function run(command: string, args: string[], env: Record<string, string>): Promise<number> {
  const child = spawn(command, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  return new Promise((resolve, reject) => child.on('error', reject).on('close', code => resolve(code ?? 1)))
}

async function playwright(config: string): Promise<number> {
  const env = await appEnv()
  // Derleme de gerçek ayarları görmez. CI kendi adımında derler.
  const failed = process.env.CI ? 0 : await run('next', ['build'], env)
  return failed || run('playwright', ['test', '--config', config, ...rest], { ...env, NODE_OPTIONS: '--conditions=react-server' })
}

function vitest(url: string): Promise<number> {
  return run('vitest', ['run', '--config', 'vitest.db.config.ts', ...rest], { SEDEF_DB_TEST_URL: url })
}

/** Boş değerler `.env.local` içindeki gerçek ayarların kullanılmasını engeller. Kodlar gerçek e-posta ile gitmez. */
async function appEnv(): Promise<Record<string, string>> {
  const url = await startLocal()
  return {
    DATABASE_URL: await prepareApp(readConnection('TEST_DATABASE_URL', { TEST_DATABASE_URL: url })),
    DATABASE_URL_DIRECT: '',
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    BETTER_AUTH_URL: '',
    GMAIL_USER: '',
    GMAIL_APP_PASSWORD: '',
    ABLY_API_KEY: '',
  }
}

/** Aynı sunucudaki başka bir veritabanı yeterince ayrı değildir, roller sunucu genelindedir. */
function separateServer(): string {
  const connection = readConnection('TEST_DATABASE_URL')
  for (const name of ['DATABASE_URL', 'DATABASE_URL_DIRECT'] as const) {
    if (process.env[name] && sameTarget({ ...connection, database: '' }, { ...readConnection(name), database: '' })) {
      throw new Error('TEST_DATABASE_URL canlı sunucuyu gösteriyor. Neon üzerinde ayrı bir dal kullan')
    }
  }
  return process.env.TEST_DATABASE_URL ?? ''
}
