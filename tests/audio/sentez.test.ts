import { describe, expect, test } from 'vitest'
import { recipes, soundNames, synthesize, type SoundName } from '@/audio/synth'

const RATE = 24_000
const effects = soundNames.filter(name => name !== 'ortam')
const peakOf = (data: Float32Array) => data.reduce((max, value) => Math.max(max, Math.abs(value)), 0)

/** Sesi ayırt eden kaba ölçüler: -40 dB'ye kadar süre, sıfır geçişinden parlaklık ve vuruş sayısı. */
function features(name: SoundName) {
  const data = synthesize(name, 0, RATE)
  const seconds = data.findLastIndex(value => Math.abs(value) > recipes[name].peak / 100) / RATE
  // Parlaklık, ardışık örnek farkının enerjisinin toplam enerjiye oranından bulunur.
  let [energy, slope] = [0, 0]
  data.forEach((value, i) => {
    energy += value ** 2
    slope += (value - (data[i - 1] ?? 0)) ** 2
  })
  const hz = Math.sqrt(slope / energy) * RATE / (2 * Math.PI)
  return { seconds, hz, count: strikes(name).length }
}
/** 4 ms'lik pencerelerde öncekine göre sıçrayan düzey, yeni vuruş sayılır. */
function strikes(name: SoundName): number[] {
  const data = synthesize(name, 0, RATE)
  const step = RATE * 0.004
  const levels = Array.from({ length: Math.floor(data.length / step) }, (_, i) => peakOf(data.subarray(i * step, (i + 1) * step)))
  return levels.flatMap((level, i) => (level > 0.1 && level > 1.5 * (levels[i - 1] ?? 0) && level > 1.5 * (levels[i - 2] ?? 0) ? [i * 4] : []))
}

describe('üretilen sesler', () => {
  test('her çeşit geçerlidir, düzeyi tutar, çıt sesiyle başlamaz ve bitmez', () => {
    const wrong = soundNames.flatMap(name => Array.from({ length: recipes[name].variants }, (_, variant) => {
      const data = synthesize(name, variant, RATE)
      const mean = data.reduce((sum, value) => sum + value, 0) / data.length
      const ends = name === 'ortam' ? Math.abs(data[0]! - data.at(-1)!) < 0.05 : data[0] === 0 && data.at(-1) === 0
      const good = data.every(Number.isFinite) && Math.abs(peakOf(data) - recipes[name].peak) < 1e-3 && Math.abs(mean) < 0.01 && ends
      return good ? [] : [`${name} ${variant}`]
    }).flat())
    expect(wrong).toEqual([])
  })

  test('aynı ses tekrar üretilince değişmez, çeşitleri birbirinden farklıdır', () => {
    for (const name of effects) {
      expect(synthesize(name, 0, RATE)).toEqual(synthesize(name, 0, RATE))
      if (recipes[name].variants > 1) expect(synthesize(name, 0, RATE)).not.toEqual(synthesize(name, 1, RATE))
    }
  })

  test('olaylar süre, parlaklık veya vuruş sayısıyla birbirinden ayrılır', () => {
    const all = effects.map(name => ({ name, ...features(name) }))
    const close = all.flatMap((a, i) => all.slice(i + 1)
      .filter(b => a.count === b.count && Math.max(a.seconds / b.seconds, b.seconds / a.seconds) < 1.3 && Math.max(a.hz / b.hz, b.hz / a.hz) < 1.3)
      .map(b => `${a.name} ~ ${b.name}`))
    expect(close).toEqual([])
  })

  test('zar düzensiz tıkırdar, kırma çift vurur, pul tek vurur', () => {
    expect(strikes('zar').length).toBeGreaterThanOrEqual(2)
    expect(strikes('kir')).toHaveLength(2)
    expect(strikes('pul')).toHaveLength(1)
  })
})
