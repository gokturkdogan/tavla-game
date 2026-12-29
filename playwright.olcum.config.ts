import { defineConfig, devices } from '@playwright/test'
import base from './playwright.db.config.ts'

// `pnpm olcum` çalıştırır. Üretim derlemesini ve geçici veritabanını kullanır. Sayılar bu bilgisayara aittir, fiziksel telefon yerine geçmez.
export default defineConfig({
  ...base,
  testDir: 'tests/olcum',
  outputDir: '.artifacts/test-results-olcum',
  // Ölçümler birbirinin kare süresini bozmasın.
  workers: 1,
  reporter: 'line',
  use: { ...base.use, trace: 'off', video: 'off', actionTimeout: 10_000, navigationTimeout: 15_000 },
  projects: [{ name: 'olcum', use: { ...devices['Pixel 7'], locale: 'tr-TR', launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] } } }],
})
