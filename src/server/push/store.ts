import 'server-only'
import { and, desc, eq, gt, ne, sql } from 'drizzle-orm'
import type { Locale } from '@/i18n/locale'
import { transact, type Database } from '@/server/db/client'
import { profiles, pushDevices, session } from '@/server/db/schema'
import type { PushTarget } from './sender'

const { sessionId, endpoint, p256dh, auth } = pushDevices
/** Bir oyuncunun haber verilecek en yeni cihazları. */
const MAX_DEVICES = 10

export async function saveDevice(database: Database, id: string, target: PushTarget): Promise<void> {
  await transact(database, async tx => {
    // Kayıtlar sırayla yazılır, aynı telefonu bildiren iki oturum benzersiz adreste çarpışmaz.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('sedef-cihaz'))`)
    // Aynı telefonda oturum açan yeni oyuncu, öncekinin bildirimlerini devralmaz. Kayıt el değiştirir.
    await tx.delete(pushDevices).where(and(eq(endpoint, target.endpoint), ne(sessionId, id)))
    await tx.insert(pushDevices).values({ sessionId: id, ...target }).onConflictDoUpdate({ target: sessionId, set: target })
  })
}

export async function removeDevice(database: Database, id: string): Promise<void> {
  await database.delete(pushDevices).where(eq(sessionId, id))
}

/** Aboneliği biten cihaz. */
export async function forgetTarget(database: Database, target: PushTarget): Promise<void> {
  await database.delete(pushDevices).where(eq(endpoint, target.endpoint))
}

/** Oturumu süren cihazlar. Dil, bildirimi alacak oyuncunundur. */
export const readDevices = (database: Database, userId: string): Promise<(PushTarget & { readonly locale: Locale })[]> =>
  database.select({ endpoint, p256dh, auth, locale: profiles.locale }).from(pushDevices)
    .innerJoin(session, eq(session.id, sessionId))
    .innerJoin(profiles, eq(profiles.userId, session.userId))
    .where(and(eq(session.userId, userId), gt(session.expiresAt, sql`now()`)))
    .orderBy(desc(pushDevices.createdAt))
    .limit(MAX_DEVICES)
