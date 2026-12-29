import { expect, it } from 'vitest'
import { specialAvatarIds } from '@/avatars'
import { winRates } from '@/play/rewards'
import { boardSeenBy, boardSetIds, checkerSetIds, diceSetIds, effectIds, frameIds, isItemId, isTreatId, itemIds, itemPrices, treatGroups, treatIds, treatPrices, wearKindOf } from '@/shop'

it('her ürünün benzersiz kimliği ve tam sayı fiyatı var', () => {
  expect(new Set([...itemIds, ...treatIds]).size).toBe(itemIds.length + treatIds.length)
  expect(itemIds).toHaveLength(specialAvatarIds.length + frameIds.length + effectIds.length + checkerSetIds.length + diceSetIds.length + boardSetIds.length)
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

it('menü her ikramı bir kez gösterir, nargilenin en az beş aroması var', () => {
  expect(Object.values(treatGroups).flat().sort()).toEqual([...treatIds].sort())
  expect(treatGroups.nargile.length).toBeGreaterThanOrEqual(5)
})

it('her kozmetiğin takıldığı yer bellidir, avatar kendi yerinde durur', () => {
  const kinds = [[frameIds, 'frame'], [effectIds, 'effect'], [checkerSetIds, 'checkers'], [diceSetIds, 'dice'], [boardSetIds, 'board'], [specialAvatarIds, null]] as const
  for (const [ids, kind] of kinds) expect(new Set(ids.map(wearKindOf))).toEqual(new Set([kind]))
})

it('özel tahta tek tarafta ise iki oyuncu da onu, iki tarafta ise herkes kendininkini görür', () => {
  const seen = (A: 'tahta-gul' | null, B: 'tahta-neon' | null) => (['A', 'B'] as const).map(viewer => boardSeenBy(viewer, { A: { board: A }, B: { board: B } }))
  expect(seen(null, null)).toEqual([null, null])
  expect(seen('tahta-gul', null)).toEqual(['tahta-gul', 'tahta-gul'])
  expect(seen(null, 'tahta-neon')).toEqual(['tahta-neon', 'tahta-neon'])
  expect(seen('tahta-gul', 'tahta-neon')).toEqual(['tahta-gul', 'tahta-neon'])
})
