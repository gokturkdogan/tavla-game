import type { Locale } from '@/i18n/locale'

/** Sunucudan servis çalışanına giden telefon bildirimi. Başlığı oyunun adıdır, `path` dokununca açılan sayfadır. */
export type PushMessage = { readonly text: string; readonly path: `/${string}`; readonly locale: Locale }
