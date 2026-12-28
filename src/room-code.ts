/**
 * Davet kodu. Harfler Latin ve Kiril alfabesinde aynı görünür, iki klavyeyle de yazılabilir.
 * Karışan 0–O, 1–I ve 8–B çiftlerinden yalnız 8 vardır. 18 işaret, 8 hane: yaklaşık 11 milyar kod.
 */
export const codeAlphabet = 'ACEHKMPTXY23456789'
export const codeLength = 8

const cyrillic: Readonly<Record<string, string>> = { А: 'A', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', Р: 'P', Т: 'T', Х: 'X', У: 'Y', З: '3' }

/** Yazılan veya bağlantıdan gelen metni koda çevirir. Boşluk ve tire atılır. Kod değilse null döner. */
export function parseCode(text: string): string | null {
  const code = [...text.toUpperCase().replace(/[\s-]/g, '')].map(letter => cyrillic[letter] ?? letter).join('')
  return code.length === codeLength && [...code].every(letter => codeAlphabet.includes(letter)) ? code : null
}

/** Okurken ve söylerken kolay olsun diye dörtlü iki grup. */
export const formatCode = (code: string): string => `${code.slice(0, 4)} ${code.slice(4)}`
