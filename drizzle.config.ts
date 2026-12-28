import { defineConfig } from 'drizzle-kit'

// Bağlantı bilgisi bilerek yok. drizzle-kit yalnız SQL üretir, `push` ve `migrate` buradan çalışamaz.
// SQL'i `pnpm db:migrate` uygular, o da önce hedefi denetler.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema/index.ts',
  out: './drizzle',
})
