/** Kalıcı avatar kimlikleri. Profillerde saklanır, bu yüzden yeniden adlandırma ve silme yapma. */
export const freeAvatarIds = [
  'tilki', 'vasak', 'kuzgun', 'karaca', 'baykus', 'fok', 'kirpi', 'leylek',
  'kaptan', 'bahcivan', 'muzisyen', 'ogretmen', 'usta', 'dansci', 'komsu', 'pilot',
] as const

/** Altınla alınan hareketli avatarlar. Fiyatları `src/shop.ts` içindedir. */
export const specialAvatarIds = [
  'hayalet', 'nazar', 'robot', 'sanskedisi', 'ahtapot', 'astronot', 'anka', 'ejder',
  'panda', 'korsan', 'buyucu', 'aslan',
] as const

export const avatarIds = [...freeAvatarIds, ...specialAvatarIds] as const

export type FreeAvatarId = (typeof freeAvatarIds)[number]
export type SpecialAvatarId = (typeof specialAvatarIds)[number]
export type AvatarId = (typeof avatarIds)[number]

/** Oyuncunun seçebildiği avatarlar: ücretsizler ve aldıkları. */
export const ownAvatars = (owned: readonly string[]): readonly AvatarId[] => [...freeAvatarIds, ...specialAvatarIds.filter(id => owned.includes(id))]

export function isAvatarId(value: unknown): value is AvatarId {
  return avatarIds.some(id => id === value)
}

export function isSpecialAvatar(id: string): id is SpecialAvatarId {
  return specialAvatarIds.some(special => special === id)
}

export function avatarSrc(id: AvatarId): string {
  return `/avatars/${id}.svg`
}

/** Hareketi azaltan oyuncuya gösterilen duran hali. Yalnız hareketli avatarlarda ayrıdır. */
export function stillAvatarSrc(id: AvatarId): string {
  return isSpecialAvatar(id) ? `/avatars/${id}-sabit.svg` : avatarSrc(id)
}
