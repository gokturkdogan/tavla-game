import { defineConfig, devices } from '@playwright/test'

// `pnpm test:e2e:db` çalıştırır. Geçici veritabanını ve gizli değerleri scripts/db/test.ts hazırlar.
const port = Number(process.env.E2E_PORT ?? 3101)
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: 'tests/e2e-db',
  outputDir: '.artifacts/test-results-db',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['dot'], ['html', { open: 'never', outputFolder: '.artifacts/playwright-db-report' }]],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'mobil-chromium', use: { ...devices['Pixel 7'] } },
    // Kuyruk bütün oyuncularındır, iki projede aynı anda koşan testler birbirinin oyuncusuyla eşleşirdi. Orada ikinci cihaz zaten WebKit'tir.
    { name: 'mobil-webkit', testIgnore: 'kuyruk.spec.ts', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    // Üretim derlemesi aynen çalışır. Yalnız Gmail'e giden bağlantı test sınırında yakalanır.
    command: process.env.CI ? `next start -p ${port}` : `next build && next start -p ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    stdout: 'pipe',
    timeout: 120_000,
    env: {
      NODE_OPTIONS: '--import ./tests/e2e-db/posta-yakala.ts',
      BETTER_AUTH_URL: baseURL,
      GMAIL_USER: 'sedef@example.test',
      GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
    },
  },
})
