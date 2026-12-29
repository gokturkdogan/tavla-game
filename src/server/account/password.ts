import 'server-only'
import { and, eq, ne } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { transact, type Database } from '@/server/db/client'
import { account, session } from '@/server/db/schema'

/** Better Auth'un şifreli hesap için aradığı sağlayıcı adı. */
const providerId = 'credential'

/**
 * Üyenin şifresini yazar ve `keep` dışındaki oturumlarını kapatır. Şifresini unutan oyuncunun hesabına girmiş biri böylece düşer.
 * Satırın kimliği üyeden türer, bu yüzden aynı anda gelen iki kayıt ikinci bir şifre açamaz.
 */
export async function writePassword(database: Database, userId: string, password: string, keep: string): Promise<void> {
  const hash = await hashPassword(password)
  await transact(database, async tx => {
    await tx.insert(account).values({ id: `sifre:${userId}`, accountId: userId, providerId, userId, password: hash })
      .onConflictDoUpdate({ target: account.id, set: { password: hash, updatedAt: new Date() } })
    await tx.delete(session).where(and(eq(session.userId, userId), ne(session.token, keep)))
  })
}
