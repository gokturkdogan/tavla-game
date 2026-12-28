import 'server-only'
import { eq } from 'drizzle-orm'
import { isAvatarId, type AvatarId } from '@/avatars'
import { isLocale, type Locale } from '@/i18n/locale'
import { cleanName, nameError, nameKey } from '@/profile-name'
import type { Database } from '@/server/db/client'
import { isUniqueViolation } from '@/server/db/errors'
import { profiles } from '@/server/db/schema'
import { RequestError } from '@/server/http'

/** Rakibe de gösterilebilen alanlar. E-posta burada hiçbir zaman bulunmaz. */
export type Profile = { readonly name: string; readonly avatar: AvatarId; readonly locale: Locale }

export async function readProfile(database: Database, userId: string): Promise<Profile | null> {
  const [row] = await database.select({ name: profiles.displayName, avatar: profiles.avatarId, locale: profiles.locale })
    .from(profiles).where(eq(profiles.userId, userId))
  return row ?? null
}

export async function writeProfile(database: Database, userId: string, input: Record<'ad' | 'avatar' | 'dil', string>): Promise<void> {
  const displayName = cleanName(input.ad)
  const problem = nameError(displayName)
  if (problem) throw new RequestError(400, problem)
  if (!isAvatarId(input.avatar)) throw new RequestError(400, 'avatarSec')
  if (!isLocale(input.dil)) throw new RequestError(400, 'beklenmeyen')
  const values = { displayName, nameKey: nameKey(displayName), avatarId: input.avatar, locale: input.dil }
  // Ad yarışını benzersiz indeks çözer, önceden sorgulamak yetmezdi.
  const save = () => database.insert(profiles).values({ userId, ...values })
    .onConflictDoUpdate({ target: profiles.userId, set: { ...values, updatedAt: new Date() } })
  const taken = (error: unknown) => isUniqueViolation(error, 'profiles_name_key_unique')
  try {
    // Üyenin eşzamanlı iki ilk kaydı kendi adında çakışabilir. İkinci deneme kesinleşen kendi satırını günceller.
    await save().catch(error => { if (taken(error)) return save(); throw error })
  } catch (error) {
    if (taken(error)) throw new RequestError(409, 'adAlinmis')
    throw error
  }
}

export async function writeLocale(database: Database, userId: string, locale: Locale): Promise<void> {
  await database.update(profiles).set({ locale }).where(eq(profiles.userId, userId))
}
