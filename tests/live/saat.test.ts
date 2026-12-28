import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTurnClock } from '@/live/turn-clock'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('geri sayım', () => {
  it('kalan süreyi yukarı yuvarlar, sıfırda durur, süre işlemiyorsa boştur', () => {
    const clock = createTurnClock()
    expect(clock.seconds()).toBeNull()
    clock.sync(1, 2_400)
    expect(clock.seconds()).toBe(3)
    vi.advanceTimersByTime(400)
    expect(clock.seconds()).toBe(2)
    vi.advanceTimersByTime(60_000)
    expect(clock.seconds()).toBe(0)
    clock.sync(2, null)
    expect(clock.seconds()).toBeNull()
  })

  it('geç gelen yanıt süreyi uzatmaz, yeni sürüm yeniden başlatır', () => {
    const clock = createTurnClock()
    clock.sync(4, 30_000)
    vi.advanceTimersByTime(2_000)
    // Yanıt yolda bir saniye bekledi: 29 sn diyor, gerçekte 28 kaldı.
    clock.sync(4, 29_000)
    expect(clock.seconds()).toBe(28)
    clock.sync(4, 27_000)
    expect(clock.seconds()).toBe(27)
    clock.sync(5, 90_000)
    expect(clock.seconds()).toBe(90)
  })

  it('arka plandan dönünce eski tahmini atar', () => {
    const clock = createTurnClock()
    clock.sync(4, 30_000)
    clock.sync(4, 32_000)
    expect(clock.seconds()).toBe(30)
    clock.sync(4, 32_000, true)
    expect(clock.seconds()).toBe(32)
  })

  it('cihazın saati oynarsa sunucunun dediğine döner', () => {
    let now = 1_000_000
    const clock = createTurnClock(() => now)
    clock.sync(4, 30_000)
    now += 3_600_000
    expect(clock.seconds()).toBe(0)
    clock.sync(4, 29_000)
    expect(clock.seconds()).toBe(29)
  })

  it('dinleyeni saniyede bir uyarır, süre bitince ve dinleyen kalmayınca susar', () => {
    const clock = createTurnClock()
    const seen: (number | null)[] = []
    clock.sync(1, 3_500)
    const stop = clock.subscribe(() => { seen.push(clock.seconds()) })
    vi.advanceTimersByTime(10_000)
    expect(seen).toEqual([3, 2, 1, 0])
    clock.sync(2, 5_000)
    stop()
    vi.advanceTimersByTime(10_000)
    expect(seen).toEqual([3, 2, 1, 0, 5])
    expect(vi.getTimerCount()).toBe(0)
  })
})
