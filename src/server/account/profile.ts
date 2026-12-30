import 'server-only'
import { and, eq } from 'drizzle-orm'
import { isAvatarId, isSpecialAvatar } from '@/avatars'
import { isLocale, type Locale } from '@/i18n/locale'
import type { SeatedPlayer } from '@/play/match-view'
import { cleanName, nameError, nameKey } from '@/profile-name'
import type { Database } from '@/server/db/client'
import { isUniqueViolation } from '@/server/db/errors'
import { ownedItems, profiles, user } from '@/server/db/schema'
import { RequestError } from '@/server/http'
import { playerColumns, setColumns } from './look'

/** Rakibe de gösterilebilen alanlar. E-posta burada hiçbir zaman bulunmaz. */
export type Profile = SeatedPlayer & { readonly locale: Locale }

export async function readProfile(database: Database, userId: string): Promise<Profile | null> {
  const [row] = await database.select({ ...playerColumns, ...setColumns, locale: profiles.locale })
    .from(profiles).where(eq(profiles.userId, userId))
  return row ?? null
}

/** Hesabın dili. Yalnız o adrese giden e-postada kullanılır, isteği yapana söylenmez. */
export async function readLocaleByEmail(database: Database, email: string): Promise<Locale | null> {
  const [row] = await database.select({ locale: profiles.locale })
    .from(user).innerJoin(profiles, eq(profiles.userId, user.id)).where(eq(user.email, email))
  return row?.locale ?? null
}

/** Oyuncuya gidecek e-postanın adresi ve dili. Yalnız postayı hazırlayan sunucu kodu okur, hiçbir yanıta girmez. */
export async function readAddress(database: Database, userId: string): Promise<{ email: string; locale: Locale } | null> {
  const [row] = await database.select({ email: user.email, locale: profiles.locale })
    .from(user).innerJoin(profiles, eq(profiles.userId, user.id)).where(eq(user.id, userId))
  return row ?? null
}

export async function writeProfile(database: Database, userId: string, input: Record<'ad' | 'avatar' | 'dil', string>): Promise<void> {
  const displayName = cleanName(input.ad)
  const problem = nameError(displayName)
  if (problem) throw new RequestError(400, problem)
  if (!isAvatarId(input.avatar)) throw new RequestError(400, 'avatarSec')
  if (!isLocale(input.dil)) throw new RequestError(400, 'beklenmeyen')
  if (isSpecialAvatar(input.avatar)) {
    // Alınan ürün silinmediği için ayrı sorgu yeterlidir.
    const [owned] = await database.select({ itemId: ownedItems.itemId }).from(ownedItems)
      .where(and(eq(ownedItems.userId, userId), eq(ownedItems.itemId, input.avatar)))
    if (!owned) throw new RequestError(403, 'urunSeninDegil')
  }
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
