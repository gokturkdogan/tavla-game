// Bekleyen migration'ları seçilen hedefe uygular. Hedef her seferinde açıkça yazılır, derleme veya deploy bunu çağırmaz.
// Kullanım: pnpm db:migrate test | canli
import { readConnection, sameTarget } from '../../src/server/env.ts'
import { AdminError, applyMigrations, describe, withClient } from './admin.ts'

const target = process.argv[2]
if (process.argv.length !== 3 || (target !== 'test' && target !== 'canli')) {
  console.error('Kullanım · pnpm db:migrate test | canli')
  process.exit(2)
}

try {
  const connection = readConnection(target === 'canli' ? 'DATABASE_URL_DIRECT' : 'TEST_DATABASE_URL')
  if (target === 'test' && process.env.DATABASE_URL && sameTarget(connection, readConnection('DATABASE_URL'))) {
    throw new AdminError('TEST_DATABASE_URL canlı veritabanını gösteriyor')
  }
  const { before, after } = await withClient(connection, applyMigrations)
  console.log(`OK · ${target} · ${before.pending} migration uygulandı, toplam ${after.applied} · ${after.tables.length} tablo`)
} catch (error) {
  console.error('HATA · ' + target + ' · ' + describe(error))
  process.exitCode = 1
}
