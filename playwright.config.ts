import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)
const start = `next start -p ${port}`

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: '.artifacts/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['dot'], ['html', { open: 'never', outputFolder: '.artifacts/playwright-report' }]],
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'mobil-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'mobil-webkit', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    // CI derlemeyi ayrı adımda yapar. Yerelde her koşu güncel üretim derlemesini sınar.
    command: process.env.CI ? start : `next build && ${start}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    stdout: 'pipe',
    timeout: 120_000,
  },
})
