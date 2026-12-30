/**
 * Kanaldan geçen tek mesaj. Durum taşımaz, yalnız "yenisi var" der. Ekran güncel hâli oturumla korunan uçtan çeker,
 * bu yüzden kaybolan, geciken veya yinelenen bildirim yanlış tahta gösteremez.
 */
export type Notice =
  | { readonly type: 'match'; readonly id: string; readonly revision: number }
  | { readonly type: 'rematch' | 'treat' | 'say'; readonly id: string }
  | { readonly type: 'place' | 'friend' }

/** Ekranın dinlediği tek konu: oyuncunun kendisi (yeri ve arkadaşlık istekleri) veya katıldığı maç. */
export type Topic = { readonly type: 'place' } | { readonly type: 'match'; readonly id: string }

/** Dışarıdan gelen mesajı okur, tanımadığını atar. */
export function parseNotice(value: unknown): Notice | null {
  let data = value
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return null
    }
  }
  if (typeof data !== 'object' || data === null) return null
  const { type, id, revision } = data as Record<string, unknown>
  if (type === 'place' || type === 'friend') return { type }
  if (typeof id !== 'string') return null
  if (type === 'rematch' || type === 'treat' || type === 'say') return { type, id }
  return type === 'match' && typeof revision === 'number' && Number.isSafeInteger(revision) ? { type, id, revision } : null
}
