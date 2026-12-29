import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)
const start = `next start -p ${port}`
// Önizleme sayfaları yalnız next dev'de bulunur. Yerelde açık bir `pnpm dev` varsa o kullanılır.
const previewPort = Number(process.env.ONIZLEME_PORT ?? 3000)
const preview = `http://localhost:${previewPort}`
const previewSpec = /onizleme\.spec\.ts$/
// Mac'te 3D masa ekran kartıyla çizilir ve testler hızlanır. CI yazılım çizicisini kullanır.
const gpu = process.platform === 'darwin' && !process.env.CI ? ['--use-angle=metal'] : []

// Bu testler sunucu verisi kullanmaz. Boş değerler `.env.local` içindeki canlı veritabanı ve posta anahtarlarının yüklenmesini önler.
const env = Object.fromEntries(['DATABASE_URL', 'DATABASE_URL_DIRECT', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'GMAIL_USER', 'GMAIL_APP_PASSWORD'].map(name => [name, '']))

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: '.artifacts/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['dot'], ['html', { open: 'never', outputFolder: '.artifacts/playwright-report' }]],
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure', video: 'retain-on-failure' },
  projects: [
    { name: 'mobil-chromium', testIgnore: previewSpec, use: { ...devices['Pixel 7'] } },
    { name: 'mobil-webkit', testIgnore: previewSpec, use: { ...devices['iPhone 15'] } },
    { name: 'onizleme', testMatch: previewSpec, use: { ...devices['Pixel 7'], baseURL: preview, launchOptions: { args: gpu } } },
  ],
  webServer: [
    {
      // CI derlemeyi ayrı adımda yapar. Yerelde her koşu güncel üretim derlemesini sınar.
      command: process.env.CI ? start : `next build && ${start}`,
      url: `http://127.0.0.1:${port}`,
      reuseExistingServer: false,
      stdout: 'pipe',
      timeout: 120_000,
      env,
    },
    {
      command: `next dev -p ${previewPort}`,
      url: `${preview}/onizleme/giris`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env,
    },
  ],
})
