export const locales = ['tr', 'ru'] as const
export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = 'tr'
export const localeCookie = 'sedef-dil'

export function isLocale(value: unknown): value is Locale {
  return locales.some(locale => locale === value)
}

/** Kayıtlı seçim önce gelir, sonra tarayıcının desteklenen en öncelikli dili, en son Türkçe. */
export function resolveLocale(saved: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(saved)) return saved
  const preferred = (acceptLanguage ?? '')
    .split(',')
    .map(entry => {
      const [tag = '', ...params] = entry.trim().toLowerCase().split(';')
      const q = params.map(param => param.trim()).find(param => param.startsWith('q='))
      const weight = q ? Number(q.slice(2)) : 1
      return { language: tag.split('-')[0], weight: Number.isFinite(weight) ? weight : 0 }
    })
    .filter(entry => entry.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .find(entry => isLocale(entry.language))
  return isLocale(preferred?.language) ? preferred.language : defaultLocale
}

/** Dil adları her arayüz dilinde kendi yazımıyla gösterilir. */
export const localeNames: Record<Locale, string> = { tr: 'Türkçe', ru: 'Русский' }
