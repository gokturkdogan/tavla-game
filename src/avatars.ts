/** Kalıcı avatar kimlikleri. Profillerde saklanır, bu yüzden yeniden adlandırma ve silme yapma. */
export const avatarIds = [
  'tilki', 'vasak', 'kuzgun', 'karaca', 'baykus', 'fok', 'kirpi', 'leylek',
  'kaptan', 'bahcivan', 'muzisyen', 'ogretmen', 'usta', 'dansci', 'komsu', 'pilot',
] as const

export type AvatarId = (typeof avatarIds)[number]

export function isAvatarId(value: unknown): value is AvatarId {
  return avatarIds.some(id => id === value)
}

export function avatarSrc(id: AvatarId): string {
  return `/avatars/${id}.svg`
}
