import { defineConfig, devices } from '@playwright/test'
import base from './playwright.db.config.ts'

// `pnpm tanitim` çalıştırır. README'deki hareketli görselleri üretim derlemesinden, geçici veritabanındaki örnek oyuncularla çeker.
export default defineConfig({
  ...base,
  testDir: 'tests/tanitim',
  outputDir: '.artifacts/test-results-tanitim',
  // Kayıtlar birbirinin kare hızını bozmasın.
  workers: 1,
  reporter: 'line',
  use: { ...base.use, trace: 'off', video: 'off', actionTimeout: 10_000, navigationTimeout: 15_000 },
  projects: [{
    name: 'tanitim',
    use: {
      ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR',
      launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] },
    },
  }],
})
