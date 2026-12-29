import { describe, expect, test } from 'vitest'
import { cleanName, nameError, nameKey } from '@/profile-name'

const check = (input: string) => nameError(cleanName(input))

describe('takma ad', () => {
  test.each(['Işıl', 'Ömer Çağrı', 'Щукин', 'Ёжик_7', 'Âlâ-34', 'Ali', 'Yirmi Harflik Bir Ad'])('%s kabul edilir', name => {
    expect(check(name)).toBeNull()
    expect(cleanName(name)).toBe(name)
  })

  test('kenar ve art arda boşluklar temizlenir, ayrık yazılmış harf birleşir', () => {
    expect(cleanName('  Ali   Can \n')).toBe('Ali Can')
    expect(cleanName('S\u0327ule')).toBe('Şule')
    expect(cleanName('и\u0306ога')).toBe('йога')
  })

  test.each<[string, string, string]>([
    ['iki harf', 'Al', 'adKisa'],
    ['yalnız boşluk', '     ', 'adKisa'],
    ['21 karakter', 'a'.repeat(21), 'adUzun'],
    ['harfsiz', '1234', 'adKarakter'],
    ['yalnız ayırıcı', '_-_', 'adKarakter'],
    ['emoji', 'Ali 🎲', 'adKarakter'],
    ['kontrol karakteri', 'Ali\u0007Can', 'adKarakter'],
    ['satır sonu', 'Ali\nCan', 'adKarakter'],
    ['bölünmez boşluk', 'Ali\u00a0Can', 'adKarakter'],
    ['sıfır genişlik', 'Ali\u200bCan', 'adKarakter'],
    ['yön değiştirme', 'Ali\u202enaC', 'adKarakter'],
    ['yalıtma işareti', '\u2066Ali\u2069', 'adKarakter'],
    ['tam genişlik harf', 'Ａｌｉ', 'adKarakter'],
    ['Yunanca benzer', 'Αli', 'adKarakter'],
    ['üst üste aksan', 'Ali\u0301\u0301\u0301', 'adKarakter'],
    ['HTML', '<b>Ali</b>', 'adKarakter'],
    ['adres', 'https://a.b', 'adKarakter'],
  ])('%s reddedilir', (_, name, error) => {
    expect(check(name)).toBe(error)
  })

  test.each<[string, string]>([
    ['Kaptan', 'KAPTAN'],
    ['Işıl', 'ISIL'],
    ['İnci', 'inci'],
    ['Şule', 'Sule'],
    ['Лёша', 'Леша'],
    ['Андрей', 'андреи'],
    ['Ali Can', 'Ali_Can'],
    ['Ali-Can', 'AliCan'],
    ['Ali', 'AIi'],
    ['Pascha', 'Раsсhа'],
    ['MAKSAT', 'МАКSАТ'],
    ['Oya', '0ya'],
  ])('%s ile %s aynı addır', (first, second) => {
    expect(nameKey(second)).toBe(nameKey(first))
  })

  test('farklı adlar ayrı kalır', () => {
    const names = ['Kaan', 'Can', 'Hasan', 'Hakan', 'Иван', 'Ирина', 'Марина', 'Oya', 'Ayla']
    expect(new Set(names.map(nameKey)).size).toBe(names.length)
  })

  test.each(['Tavla', 'TAVLA', 'Sedef', 'SEDEF', 'Ѕedef'.replace('Ѕ', 'S'), 'Аdmin', 'A d m i n', 'Yonetici', 'админ', 'Destek'])('%s ayrılmıştır', name => {
    expect(check(name)).toBe('adAlinmis')
  })
})
