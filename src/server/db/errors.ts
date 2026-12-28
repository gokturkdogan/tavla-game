/** Kayda yazılabilen tek hata bilgisi. PostgreSQL ve Drizzle mesajları host, kullanıcı ve sorgu değerlerini taşır. */
export type DatabaseError = { readonly code: string; readonly constraint: string | null }

/** Drizzle asıl hatayı `cause` içine sarar. Veritabanı veya bağlantı hatası değilse null döner. */
export function databaseErrorOf(error: unknown): DatabaseError | null {
  for (let current = error, depth = 0; current instanceof Error && depth < 5; current = current.cause, depth++) {
    const { code, constraint } = current as Error & { code?: unknown; constraint?: unknown }
    if (typeof code === 'string') return { code, constraint: typeof constraint === 'string' ? constraint : null }
  }
  return null
}

export const isUniqueViolation = (error: unknown, constraint: string): boolean => {
  const found = databaseErrorOf(error)
  return found?.code === '23505' && found.constraint === constraint
}
