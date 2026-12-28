import { expect, test } from 'vitest'
import { codeAlphabet, codeLength, formatCode, parseCode } from '@/room-code'

test('kod alfabesinde karışan işaret yoktur', () => {
  expect(new Set(codeAlphabet).size).toBe(codeAlphabet.length)
  expect(codeAlphabet).not.toMatch(/[01BDGIJLOQSUVWZ]/)
  expect(codeAlphabet.length ** codeLength).toBeGreaterThan(1e10)
})

test('küçük harf, boşluk, tire ve Kiril karşılıkları aynı kodu verir', () => {
  for (const text of ['ACEH3456', 'aceh 3456', ' ACEH-3456 ', 'асен З456', formatCode('ACEH3456')]) expect(parseCode(text), text).toBe('ACEH3456')
  for (const text of ['', 'ACEH345', 'ACEH34567', 'ACEH345O', 'https://x', 'ACEH345Ж']) expect(parseCode(text), text).toBeNull()
})
