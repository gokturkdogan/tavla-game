import { defineConfig, devices } from '@playwright/test'
import { testKey } from './tests/e2e-db/sahte-ably.ts'

// `pnpm test:e2e:db` çalıştırır. Geçici veritabanını ve gizli değerleri scripts/db/test.ts hazırlar.
const port = Number(process.env.E2E_PORT ?? 3101)
const baseURL = `http://localhost:${port}`
const env = { GMAIL_USER: 'sedef@example.test', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' }
const preload = (...files: string[]) => files.map(file => `--import ./tests/e2e-db/${file}.ts`).join(' ')

export default defineConfig({
  testDir: 'tests/e2e-db',
  outputDir: '.artifacts/test-results-db',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['dot'], ['html', { open: 'never', outputFolder: '.artifacts/playwright-db-report' }]],
  use: { baseURL, trace: 'retain-on-failure', video: 'retain-on-failure' },
  projects: [
    { name: 'mobil-chromium', use: { ...devices['Pixel 7'] } },
    // Kuyruk bütün oyuncularındır, iki projede aynı anda koşan testler birbirinin oyuncusuyla eşleşirdi. Orada ikinci cihaz zaten WebKit'tir.
    { name: 'mobil-webkit', testIgnore: 'kuyruk.spec.ts', use: { ...devices['iPhone 15'] } },
  ],
  // Aynı üretim derlemesi iki kez açılır: anahtarsız temel mod ve bildirim sağlayıcılı mod. Yalnız Gmail'e ve Ably'ye giden bağlantı yakalanır.
  webServer: [
    { port, ABLY_API_KEY: '', NODE_OPTIONS: preload('posta-yakala') },
    { port: port + 1, ABLY_API_KEY: testKey, NODE_OPTIONS: preload('posta-yakala', 'ably-yakala') },
  ].map(({ port, ...own }) => ({
    command: `next start -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    stdout: 'pipe' as const,
    timeout: 60_000,
    env: { ...env, ...own, BETTER_AUTH_URL: `http://localhost:${port}` },
  })),
})
