import { describe, expect, it } from 'vitest'
import { resolveLocale } from './locale'

describe('resolveLocale', () => {
  it.each([
    ['ru', 'tr-TR,tr;q=0.9', 'ru'],
    ['de', 'ru-RU', 'ru'],
    [undefined, 'ru-RU,ru;q=0.9,en;q=0.8', 'ru'],
    [undefined, 'en-US,en;q=0.9,ru;q=0.4,tr;q=0.7', 'tr'],
    [undefined, 'de-DE,de;q=0.9', 'tr'],
    [undefined, 'ru;q=0, en', 'tr'],
    [undefined, 'ru;q=abc', 'tr'],
    [undefined, '', 'tr'],
    [undefined, null, 'tr'],
  ])('kayıtlı %s ve başlık %s için %s seçer', (saved, header, expected) => {
    expect(resolveLocale(saved, header)).toBe(expected)
  })
})
