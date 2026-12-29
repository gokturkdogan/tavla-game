import { expect, it } from 'vitest'
import { specialAvatarIds } from '@/avatars'
import { winRates } from '@/play/rewards'
import { effectIds, frameIds, isItemId, isTreatId, itemIds, itemPrices, treatIds, treatPrices } from '@/shop'

it('her ürünün benzersiz kimliği ve tam sayı fiyatı var', () => {
  expect(new Set([...itemIds, ...treatIds]).size).toBe(itemIds.length + treatIds.length)
  expect(itemIds).toHaveLength(specialAvatarIds.length + frameIds.length + effectIds.length)
  for (const price of [...Object.values(itemPrices), ...Object.values(treatPrices)]) expect(Number.isInteger(price) && price > 0).toBe(true)
})

it('tek galibiyet en az bir ikrama yeter, ikram kalıcı üründen ucuzdur', () => {
  expect(Math.min(...Object.values(treatPrices))).toBeLessThanOrEqual(winRates.normal.gold)
  expect(Math.max(...Object.values(treatPrices))).toBeLessThan(Math.min(...Object.values(itemPrices)))
})

it('ücretsiz avatar ve bilinmeyen ad ürün sayılmaz', () => {
  expect(['tilki', 'cay', '', null, 'constructor'].some(isItemId)).toBe(false)
  expect(['hayalet', 'toString', undefined].some(isTreatId)).toBe(false)
})
