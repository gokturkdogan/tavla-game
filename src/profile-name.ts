/** Görünen ad kuralları. Aynı işlev formda ve sunucuda çalışır, son söz sunucunundur. */
export const nameLength = { min: 3, max: 20 } as const

export type NameError = 'adKisa' | 'adUzun' | 'adKarakter' | 'adAlinmis'

// Türkçe ve temel Latin, Rusça Kiril, rakam, boşluk, alt çizgi, tire. İzin listesi olduğu için
// kontrol karakteri, sıfır genişlik, yön işareti ve emoji ayrıca aranmaz.
const ALLOWED = /^[a-zA-ZçğıöşüâîûÇĞİÖŞÜÂÎÛа-яёА-ЯЁ0-9 _-]*$/
const LETTER = /\p{L}/u

/** Birbirine benzeyen harfler tek harfe iner. Anahtar yalnız karşılaştırma içindir, gösterilmez. */
const LOOKALIKES: Readonly<Record<string, string>> = {
  а: 'a', в: 'b', е: 'e', з: '3', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x',
  ı: 'i', l: 'i', 1: 'i', 0: 'o',
}

/** Kenar boşluklarını atar, art arda boşlukları birleştirir, birleşik harfleri tek karaktere indirir. */
export const cleanName = (input: string): string => input.normalize('NFC').trim().replace(/ {2,}/g, ' ')

/**
 * Benzersizlik anahtarı. Büyük/küçük harf, aksan (ş–s, ё–е, й–и), boşluk, `_`, `-` ve
 * Latin–Kiril benzerleri yeni ad sayılmaz. Kural değişirse kayıtlı anahtarlar da yenilenmelidir.
 */
export const nameKey = (name: string): string =>
  [...name.normalize('NFKD').toLowerCase().normalize('NFKD').replace(/[\p{M} _-]/gu, '')]
    .map(letter => LOOKALIKES[letter] ?? letter)
    .join('')

const reserved = new Set(['Tavla', 'Sedef', 'Admin', 'Moderatör', 'Yönetici', 'Destek', 'Support', 'Sistem', 'Админ', 'Модератор', 'Поддержка', 'Система'].map(nameKey))

/** `cleanName` çıktısını denetler. Adın başkasında olup olmadığını yalnız veritabanı bilir. */
export function nameError(name: string): NameError | null {
  if (!ALLOWED.test(name)) return 'adKarakter'
  if (name.length < nameLength.min) return 'adKisa'
  if (name.length > nameLength.max) return 'adUzun'
  if (!LETTER.test(name)) return 'adKarakter'
  return reserved.has(nameKey(name)) ? 'adAlinmis' : null
}
