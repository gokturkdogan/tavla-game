import type { Locale } from './locale'

/** Sayıya göre değişen metin. Kategoriyi `{sayi}` seçer, Rusça one, few, many ve other ister. */
export type Plural = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>
export type Message = string | Plural
export type Values = Record<string, string | number>

type Texts = Record<string, Message>
/** Türkçesi düz metin olan anahtar Rusçada da düz metin, çoğul olan çoğul kalır. */
type Shape<T> = { readonly [K in keyof T]: T[K] extends string ? string : Plural }
export type Catalog<T extends Texts = Texts> = Record<Locale, Shape<T>>

type Names<S> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | Names<Rest> : never
type Params<M> = Names<M extends string ? M : M[keyof M]>
export type Args<M> = [Params<M>] extends [never] ? [] : [values: Record<Params<M>, string | number>]

/** Türkçe metin anahtarları ve parametreleri belirler, Rusça aynı anahtarları taşımak zorundadır. */
export function defineCatalog<const T extends Texts>(
  tr: T,
  ru: Shape<NoInfer<T>>,
): Catalog<T> {
  return { tr: tr as Shape<T>, ru }
}

/** `{ad}` alanlarını doldurur. Sayılar etkin dilin ayırıcılarıyla yazılır. */
export function format(locale: Locale, message: Message, values: Values = {}): string {
  const text = typeof message === 'string'
    ? message
    : message[new Intl.PluralRules(locale).select(Number(values.sayi))] ?? message.other
  return text.replace(/\{(\w+)\}/g, (field, name: string) => {
    const value = values[name] ?? field
    return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value
  })
}

/** Gün, ay ve yıl. Saat dilimi verilmezse cihazınki kullanılır. */
export function formatDate(locale: Locale, date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone }).format(date)
}
