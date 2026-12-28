import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'
import { eq, lt, sql } from 'drizzle-orm'
import type { Database } from '@/server/db/client'
import { rateLimit } from '@/server/db/schema'
import { RequestError } from '@/server/http'

export type Limit = { readonly name: string; readonly max: number; readonly seconds: number }

const DAY = 24 * 60 * 60 * 1000
const now = sql`(extract(epoch from clock_timestamp()) * 1000)::bigint`

export type Limiter = ReturnType<typeof createLimiter>

/**
 * Bütün sunucu örneklerinin paylaştığı sabit pencereli sayaç. Saat veritabanınındır.
 * Adres ve IP düz yazılmaz, anahtarda yalnız gizli değerle alınmış özetleri bulunur.
 */
export function createLimiter(database: Database, secret: string) {
  const keyOf = ({ name }: Limit, subject: string) => `${name}:${createHmac('sha256', secret).update(`${name}:${subject}`).digest('base64url')}`
  return {
    /** Hakkı tek sorguda düşer. Hak bittiyse kalan süreyle 429 atar. */
    async take(limit: Limit, subject: string): Promise<void> {
      const key = keyOf(limit, subject)
      const over = sql`${rateLimit.lastRequest} + ${limit.seconds * 1000} <= ${now}`
      // `id` her denemede ayrıdır. Anahtarla aynı olsaydı eşzamanlı ilk istekler birincil anahtarda çakışıp hata verirdi.
      const [row] = await database.insert(rateLimit).values({ id: randomUUID(), key, count: 1, lastRequest: now }).onConflictDoUpdate({
        target: rateLimit.key,
        set: {
          count: sql`case when ${over} then 1 else ${rateLimit.count} + 1 end`,
          lastRequest: sql`case when ${over} then ${now} else ${rateLimit.lastRequest} end`,
        },
      }).returning({ count: rateLimit.count, wait: sql<string>`${rateLimit.lastRequest} + ${limit.seconds * 1000} - ${now}` })
      if (row && row.count > limit.max) throw new RequestError(429, 'cokIstek', Math.max(1, Math.ceil(Number(row.wait) / 1000)))
    },
    async release(limit: Limit, subject: string): Promise<void> {
      await database.delete(rateLimit).where(eq(rateLimit.key, keyOf(limit, subject)))
    },
    /** Hiçbir pencere bir günden uzun değildir. */
    async prune(): Promise<void> {
      await database.delete(rateLimit).where(lt(rateLimit.lastRequest, sql`${now} - ${DAY}`))
    },
  }
}
