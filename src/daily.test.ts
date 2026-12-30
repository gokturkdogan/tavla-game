import { describe, expect, it } from 'vitest'
import { dailyGifts, dailyOf, dailyPools, dayBefore, dayOf, poolGold, stepOf, streakToday, type Claim, type Pool } from './daily'
import { itemPrices } from './shop'

describe('günlük hediye', () => {
  it('gün Türkiye saatiyle gece yarısı döner', () => {
    expect(dayOf(new Date('2026-12-30T20:59:59Z'))).toBe('2026-12-30')
    expect(dayOf(new Date('2026-12-30T21:00:00Z'))).toBe('2026-12-31')
    expect(['2027-01-01', '2028-03-01', '2026-10-26'].map(dayBefore)).toEqual(['2026-12-31', '2028-02-29', '2026-10-25'])
  })

  it('seri dünle sürer, kaçırılan günde sıfırlanır, bugün açılan sandık hediyesini gösterir', () => {
    const claim: Claim = { day: '2026-12-31', streak: 7, gold: 100, item: 'pul-lale' }
    expect(dailyOf(null, '2027-01-01')).toEqual({ day: '2027-01-01', streak: 0, gift: null })
    expect(dailyOf(claim, '2027-01-01')).toEqual({ day: '2027-01-01', streak: 7, gift: null })
    expect(dailyOf(claim, '2027-01-02')).toEqual({ day: '2027-01-02', streak: 0, gift: null })
    expect(dailyOf(claim, claim.day)).toEqual({ day: claim.day, streak: 7, gift: { gold: 100, item: 'pul-lale' } })
    expect([dailyOf(claim, '2027-01-01'), dailyOf(claim, claim.day), dailyOf(claim, '2027-01-02')].map(streakToday)).toEqual([8, 7, 1])
  })

  it('hediyeler yedi günde bir başa döner', () => {
    expect([1, 2, 7, 8, 14, 15].map(stepOf)).toEqual([0, 1, 6, 0, 6, 0])
    expect(dailyGifts).toHaveLength(7)
    expect(dailyGifts.every(({ gold }) => gold > 0)).toBe(true)
  })

  it('havuzlar boş değildir, ürün yerine gelen altın havuzun en pahalısını geçmez', () => {
    for (const pool of Object.keys(dailyPools) as Pool[]) {
      expect(new Set(dailyPools[pool]).size, pool).toBe(dailyPools[pool].length)
      expect(dailyPools[pool].length, pool).toBeGreaterThan(5)
      expect(poolGold[pool]).toBeLessThan(Math.max(...dailyPools[pool].map(id => itemPrices[id])))
    }
  })
})
