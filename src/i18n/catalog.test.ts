import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { avatarNames } from './avatar-names'
import { defineCatalog, format, formatDate, type Catalog, type Message } from './catalog'
import { locales, type Locale } from './locale'
import { ortak } from './messages/ortak'
import { shopNames } from './shop-names'

const files = readdirSync(new URL('./messages/', import.meta.url)).map(file => file.replace(/\.ts$/, ''))
const catalogs = await Promise.all(files.map(async file => {
  const loaded: Record<string, Catalog> = await import(`./messages/${file}.ts`)
  return [file, loaded[file]!] as const
}))
const all: (readonly [string, Record<Locale, Record<string, Message>>])[] = [...catalogs, ['avatar-names', avatarNames], ['shop-names', shopNames]]

const variants = (message: Message) => (typeof message === 'string' ? [message] : Object.values(message))
const fields = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join()
const texts = (locale: Locale) => all.flatMap(([file, catalog]) =>
  Object.entries(catalog[locale]).flatMap(([key, message]) =>
    variants(message).map(text => ({ where: `${file}.${key}`, text }))))

/** Yalnız sorunlu anahtarları döndürür, böylece hata çıktısı katalogları dökmez. */
function mismatches(name: string, { tr, ru }: Record<Locale, Record<string, Message>>): string[] {
  const missing = (from: object, to: object, label: string) =>
    Object.keys(from).filter(key => !(key in to)).map(key => `${name}.${key} · ${label}`)
  const shapes = Object.keys(tr).filter(key => key in ru).flatMap(key => {
    const names = new Set([...variants(tr[key]!), ...variants(ru[key]!)].map(fields))
    const plurals = ([['tr', tr[key]!], ['ru', ru[key]!]] as const).flatMap(([locale, message]) =>
      typeof message === 'string' ? [] : new Intl.PluralRules(locale).resolvedOptions().pluralCategories
        .filter(category => !message[category])
        .map(category => `${name}.${key} · ${locale} ${category} biçimi eksik`))
    return [...(names.size > 1 ? [`${name}.${key} · alanlar farklı`] : []), ...plurals]
  })
  return [...missing(tr, ru, 'ru eksik'), ...missing(ru, tr, 'ru fazla'), ...shapes]
}

describe('kataloglar', () => {
  it('iki dilde aynı anahtar, alan ve çoğul biçimlerini taşır', () => {
    expect(files).toEqual(['antrenman', 'arkadas', 'bildirim', 'cihaz', 'davet', 'eposta', 'gecmis', 'giris', 'gunluk', 'hata', 'kurallar', 'lobi', 'mac', 'odul', 'ortak', 'profil', 'pwa', 'sayfa', 'soz'])
    expect(all.flatMap(([name, catalog]) => mismatches(name, catalog))).toEqual([])
  })

  it('oyunun adı iki dilde Tavla, eski ad hiçbir metinde yok', () => {
    expect(locales.map(locale => ortak[locale].baslik)).toEqual(['Tavla', 'Tavla · Короткие нарды'])
    expect(locales.flatMap(locale => texts(locale).filter(({ text }) => /sedef|седеф/i.test(text)).map(({ where }) => where))).toEqual([])
  })

  it('denetim eksik, fazla ve uyumsuz anahtarı yakalar', () => {
    expect(mismatches('x', {
      tr: { a: 'a', b: '{ad}', c: { one: '{sayi}', other: '{sayi}' } },
      ru: { b: '{isim}', c: { one: '{sayi}', other: '{sayi}' }, d: 'д' },
    })).toEqual([
      'x.a · ru eksik', 'x.d · ru fazla', 'x.b · alanlar farklı', 'x.c · ru few biçimi eksik', 'x.c · ru many biçimi eksik',
    ])
  })

  it('boş, ayrık işaretli veya alfabeleri karışmış metin içermez', () => {
    const problems = locales.flatMap(locale => texts(locale)
      .filter(({ text }) => {
        const words = text.replace(/\{\w+\}/g, '').match(/\p{L}+/gu) ?? []
        const mixed = words.some(word => /\p{Script=Cyrillic}/u.test(word) && /\p{Script=Latin}/u.test(word))
        return !text.trim() || text !== text.normalize('NFC') || mixed ||
          (locale === 'tr' && /\p{Script=Cyrillic}/u.test(text))
      })
      .map(({ where }) => `${locale} · ${where}`))
    expect(problems).toEqual([])
  })
})

describe('format', () => {
  const sample = defineCatalog(
    { sure: { one: '{sayi} saniye', other: '{sayi} saniye' } },
    { sure: { one: '{sayi} секунда', few: '{sayi} секунды', many: '{sayi} секунд', other: '{sayi} секунды' } },
  )

  it.each([
    [1, '1 секунда'], [2, '2 секунды'], [5, '5 секунд'], [11, '11 секунд'], [21, '21 секунда'],
    [90, '90 секунд'], [0, '0 секунд'], [1.5, '1,5 секунды'],
  ])('Rusça %s için doğru çoğulu seçer', (sayi, expected) => {
    expect(format('ru', sample.ru.sure, { sayi })).toBe(expected)
  })

  it('sayıyı dilin ayırıcılarıyla yazar, metni olduğu gibi bırakır', () => {
    expect(format('tr', sample.tr.sure, { sayi: 1234567.5 })).toBe('1.234.567,5 saniye')
    expect(format('ru', '{puan}', { puan: 1234567.5 }).replace(/\s/g, ' ')).toBe('1 234 567,5')
    expect(format('tr', '{ad}, sıra sende', { ad: 'Işıl İnci {ad} $&' })).toBe('Işıl İnci {ad} $&, sıra sende')
  })

  it('tarihi iki dilde yazar', () => {
    const date = new Date('2026-08-05T22:30:00Z')
    expect(formatDate('tr', date, 'Europe/Istanbul')).toBe('6 Ağustos 2026')
    expect(formatDate('ru', date, 'UTC').replace(/\s/g, ' ')).toBe('5 августа 2026 г.')
  })
})
