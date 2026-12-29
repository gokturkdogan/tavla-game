import { avatarIds, avatarSrc, specialAvatarIds, stillAvatarSrc } from '@/avatars'

/** Ağ yokken gösterilen bağımsız sayfa. Oyuncuya ait hiçbir şey içermez. */
export const offlinePath = '/cevrimdisi'

/**
 * Servis çalışanının kurulurken sakladığı dosyaların tamamı. Hepsi herkese açıktır ve oturumdan bağımsızdır.
 * Yazı tipleri adları derlemeyle değiştiği için ilk kullanımda eklenir. Başka hiçbir yanıt saklanmaz.
 */
export const cachedFiles: readonly string[] = [
  offlinePath,
  ...['icon-192', 'icon-512', 'maskable-192', 'maskable-512'].map(name => `/icons/${name}.png`),
  '/brand/masa.webp',
  ...avatarIds.map(avatarSrc),
  ...specialAvatarIds.map(stillAvatarSrc),
]

/** Bu paketin sürümü. `next.config.ts` derlemede yazar, servis çalışanı da aynı değeri taşır. */
export const version = process.env.SEDEF_SURUM ?? 'gelistirme'

/** Sayfa ile bekleyen servis çalışanı arasındaki iki mesaj. */
export type WorkerMessage = { readonly type: 'surum'; readonly version: string } | { readonly type: 'etkinles' }
