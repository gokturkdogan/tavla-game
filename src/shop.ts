import { specialAvatarIds, type AvatarId, type SpecialAvatarId } from './avatars.ts'

/**
 * Altınla alınanların kataloğu. Kimlikler hesaplarda saklanır, bu yüzden yeniden adlandırma ve silme yapma.
 * Fiyat yalnız buradan okunur, istemci fiyat göndermez.
 */
export const frameIds = ['cerceve-pirinc', 'cerceve-sedef', 'cerceve-neon', 'cerceve-buz', 'cerceve-alev', 'cerceve-gokkusagi'] as const
export const effectIds = ['isim-mavi', 'isim-pembe', 'isim-yesil', 'isim-altin', 'isim-alev', 'isim-gokkusagi'] as const
export type FrameId = (typeof frameIds)[number]
export type EffectId = (typeof effectIds)[number]
/** Bir kez alınır, hesapta kalır. */
export type ItemId = SpecialAvatarId | FrameId | EffectId

export const itemPrices: Readonly<Record<ItemId, number>> = {
  hayalet: 200, nazar: 200, robot: 250, sanskedisi: 300, ahtapot: 300, astronot: 400, anka: 500, ejder: 600,
  'cerceve-pirinc': 100, 'cerceve-sedef': 150, 'cerceve-neon': 250, 'cerceve-buz': 300, 'cerceve-alev': 400, 'cerceve-gokkusagi': 500,
  'isim-mavi': 150, 'isim-pembe': 150, 'isim-yesil': 150, 'isim-altin': 300, 'isim-alev': 350, 'isim-gokkusagi': 450,
}
export const itemIds: readonly ItemId[] = [...specialAvatarIds, ...frameIds, ...effectIds]

/** İkram o maçın masasına konur, maçla birlikte kalkar. */
export const treatIds = ['cay', 'simit', 'kahve', 'cerez', 'lokum', 'limonata', 'karpuz', 'dondurma', 'baklava', 'semaver'] as const
export type TreatId = (typeof treatIds)[number]
export const treatPrices: Readonly<Record<TreatId, number>> = {
  cay: 10, simit: 10, kahve: 15, cerez: 15, lokum: 20, limonata: 20, karpuz: 20, dondurma: 25, baklava: 30, semaver: 50,
}
/** Bir oyuncunun masaya koyabileceği ikram sayısı. Tahtanın yanında bu kadar yer vardır. */
export const TREATS_PER_PLAYER = 3

const has = <T extends string>(ids: readonly T[], value: unknown): value is T => ids.some(id => id === value)
export const isFrameId = (value: unknown): value is FrameId => has(frameIds, value)
export const isEffectId = (value: unknown): value is EffectId => has(effectIds, value)
export const isItemId = (value: unknown): value is ItemId => has(itemIds, value)
export const isTreatId = (value: unknown): value is TreatId => has(treatIds, value)

/** Oyuncunun görünüşü. Rakip de aynısını görür. */
export type Look = { readonly avatar: AvatarId; readonly frame: FrameId | null; readonly effect: EffectId | null }
/** Harcanabilir altın ve sıralamayı belirleyen puan. */
export type Balance = { readonly points: number; readonly gold: number }
/** Oyuncunun yalnız kendisinin gördüğü birikimi. */
export type Wallet = Balance & { readonly doubles: number; readonly doors: number; readonly hits: number; readonly borneOff: number }
export const emptyWallet: Wallet = { points: 0, gold: 0, doubles: 0, doors: 0, hits: 0, borneOff: 0 }

/** Satın alma veya takma sonucu: oyuncunun yeni görünüşü ve kalan altını. */
export type Purchase = { readonly look: Look; readonly gold: number }

/** Sıralamanın bir satırı. Kullanıcı kimliği taşımaz. */
export type Rank = Look & { readonly rank: number; readonly name: string; readonly points: number; readonly own: boolean }

/** İlk sıralar. `own`, oyuncu listede değilse kendi yeridir. */
export type Ranking = { readonly top: readonly Rank[]; readonly own: Rank | null }
