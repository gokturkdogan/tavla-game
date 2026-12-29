import { describe, expect, test } from 'vitest'
import { createQuality, levels, type Quality } from '@/scene/quality'

/** Kare süresi basamağa bağlı bir cihazda bir hareket oynatır. */
function move(quality: Quality, paceAt: (level: number) => number, frames = 30): boolean {
  for (let i = 0, now = 1000; i < frames; i++, now += paceAt(quality.level())) quality.frame(now)
  return quality.settle()
}

describe('uyarlanan kalite', () => {
  test('akıcı cihazda en iyi basamak kalır', () => {
    const quality = createQuality()
    for (let i = 0; i < 20; i++) expect(move(quality, () => 16.7)).toBe(false)
    expect(quality.level()).toBe(0)
  })

  test('yavaş cihaz akıcı olduğu ilk basamakta durur', () => {
    const quality = createQuality()
    const phone = (level: number) => [40, 28, 18, 14][level]!
    expect([move(quality, phone), quality.level()]).toEqual([true, 1])
    expect([move(quality, phone), quality.level()]).toEqual([true, 2])
    for (let i = 0; i < 5; i++) expect(move(quality, phone)).toBe(false)
    expect(quality.level()).toBe(2)
  })

  test('çok yavaş cihaz iki basamak birden iner ve en alttan öteye geçmez', () => {
    const quality = createQuality()
    const weak = (level: number) => [200, 120, 90, 60][level]!
    move(quality, weak)
    expect(quality.level()).toBe(2)
    for (let i = 0; i < 5; i++) move(quality, weak)
    expect(quality.level()).toBe(levels.length - 1)
  })

  test('ekran yenilemesine yuvarlanan karede tek basamak yetmezse inmeye devam eder', () => {
    const quality = createQuality()
    const rounded = (level: number) => [33.3, 33.3, 16.7, 16.7][level]!
    for (let i = 0; i < 6; i++) move(quality, rounded)
    expect(quality.level()).toBe(2)
  })

  test('hiçbir basamak işe yaramıyorsa eski görüntüye döner ve orada kalır', () => {
    const quality = createQuality()
    const capped = () => 33.3
    expect([1, 2, 3, 4].map(() => (move(quality, capped), quality.level()))).toEqual([1, 2, 3, 0])
    for (let i = 0; i < 5; i++) expect(move(quality, capped)).toBe(false)
  })

  test('çok yavaş cihaz gürültülü bir ölçüm yüzünden tam çözünürlüğe dönmez', () => {
    const quality = createQuality()
    const noisy = (level: number) => [150, 90, 70, 160][level]!
    for (let i = 0; i < 8; i++) move(quality, noisy)
    expect(quality.level()).toBe(levels.length - 1)
  })

  test('tek takılma, kısa hareket ve arka planda geçen süre kaliteyi düşürmez', () => {
    const quality = createQuality()
    let now = 0
    for (let i = 0; i < 30; i++) quality.frame(now += i === 5 ? 300 : 16)
    expect(quality.settle()).toBe(false)
    expect(move(quality, () => 60, 8)).toBe(false)
    now = 0
    for (let i = 0; i < 30; i++) quality.frame(now += i % 10 === 0 ? 5000 : 16)
    expect(quality.settle()).toBe(false)
    expect(quality.level()).toBe(0)
  })
})
