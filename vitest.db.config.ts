import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// `pnpm test:db` çalıştırır. Bağlantı adresini ve PostgreSQL'i scripts/db/test.ts hazırlar.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
    },
  },
  test: {
    include: ['tests/db/**/*.db.ts'],
    globalSetup: ['tests/db/kurulum.ts'],
    environment: 'node',
    reporters: ['dot'],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
})
