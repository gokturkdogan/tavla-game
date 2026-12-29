import { specialAvatarIds, type AvatarId, type SpecialAvatarId } from './avatars.ts'
import type { Color } from './game/index.ts'

/**
 * Altınla alınanların kataloğu. Kimlikler hesaplarda saklanır, bu yüzden yeniden adlandırma ve silme yapma.
 * Fiyat yalnız buradan okunur, istemci fiyat göndermez.
 */
export const frameIds = [
  'cerceve-pirinc', 'cerceve-sedef', 'cerceve-neon', 'cerceve-buz', 'cerceve-alev', 'cerceve-gokkusagi',
  'cerceve-telkari', 'cerceve-defne', 'cerceve-cini', 'cerceve-dalga', 'cerceve-gul', 'cerceve-simsek', 'cerceve-galaksi', 'cerceve-elmas',
] as const
export const effectIds = [
  'isim-mavi', 'isim-pembe', 'isim-yesil', 'isim-altin', 'isim-alev', 'isim-gokkusagi',
  'isim-mor', 'isim-turuncu', 'isim-krom', 'isim-buz', 'isim-deniz', 'isim-yakut', 'isim-galaksi',
] as const
/** Pul takımı iki rengi birlikte getirir: oyuncu hangi koltuğa oturursa o rengin görünüşü masaya çıkar. */
export const checkerSetIds = ['pul-gul', 'pul-yildiz', 'pul-lale', 'pul-nazar', 'pul-mermer', 'pul-telkari', 'pul-neon', 'pul-ejder'] as const
export const diceSetIds = ['zar-gul', 'zar-yildiz', 'zar-pirinc', 'zar-buz', 'zar-neon', 'zar-alev', 'zar-simsek', 'zar-galaksi'] as const
/** Masanın kendisi: çerçeve, zemin, haneler ve kakma. Kimin tahtasının göründüğünü `boardSeenBy` söyler. */
export const boardSetIds = ['tahta-gul', 'tahta-gece', 'tahta-cini', 'tahta-sedef', 'tahta-mermer', 'tahta-neon', 'tahta-ejder', 'tahta-uzay'] as const
export type FrameId = (typeof frameIds)[number]
export type EffectId = (typeof effectIds)[number]
export type CheckerSetId = (typeof checkerSetIds)[number]
export type DiceSetId = (typeof diceSetIds)[number]
export type BoardSetId = (typeof boardSetIds)[number]

/** Takılıp çıkarılan ürünler, yerlerine göre. Avatar bunların dışındadır: profilden seçilir, boş kalmaz. */
export const wearables = { frame: frameIds, effect: effectIds, checkers: checkerSetIds, dice: diceSetIds, board: boardSetIds } as const
export type WearKind = keyof typeof wearables
export type WearableId = (typeof wearables)[WearKind][number]
export const wearKinds = Object.keys(wearables) as readonly WearKind[]
/** Bir kez alınır, hesapta kalır. */
export type ItemId = SpecialAvatarId | WearableId

export const itemPrices: Readonly<Record<ItemId, number>> = {
  hayalet: 200, nazar: 200, robot: 250, sanskedisi: 300, ahtapot: 300, astronot: 400, anka: 500, ejder: 600,
  panda: 250, korsan: 350, buyucu: 450, aslan: 550,
  'cerceve-pirinc': 100, 'cerceve-sedef': 150, 'cerceve-neon': 250, 'cerceve-buz': 300, 'cerceve-alev': 400, 'cerceve-gokkusagi': 500,
  'cerceve-telkari': 150, 'cerceve-defne': 200, 'cerceve-cini': 250, 'cerceve-dalga': 300, 'cerceve-gul': 350, 'cerceve-simsek': 450, 'cerceve-galaksi': 600, 'cerceve-elmas': 800,
  'isim-mavi': 150, 'isim-pembe': 150, 'isim-yesil': 150, 'isim-altin': 300, 'isim-alev': 350, 'isim-gokkusagi': 450,
  'isim-mor': 150, 'isim-turuncu': 150, 'isim-krom': 250, 'isim-buz': 300, 'isim-deniz': 300, 'isim-yakut': 350, 'isim-galaksi': 550,
  'pul-gul': 200, 'pul-yildiz': 250, 'pul-lale': 300, 'pul-nazar': 300, 'pul-mermer': 350, 'pul-telkari': 450, 'pul-neon': 500, 'pul-ejder': 600,
  'zar-gul': 200, 'zar-yildiz': 250, 'zar-pirinc': 300, 'zar-buz': 350, 'zar-neon': 400, 'zar-alev': 500, 'zar-simsek': 600, 'zar-galaksi': 700,
  'tahta-gul': 400, 'tahta-gece': 450, 'tahta-cini': 500, 'tahta-sedef': 600, 'tahta-mermer': 700, 'tahta-neon': 800, 'tahta-ejder': 1000, 'tahta-uzay': 1200,
}
export const itemIds: readonly ItemId[] = [...specialAvatarIds, ...frameIds, ...effectIds, ...checkerSetIds, ...diceSetIds, ...boardSetIds]

/** Aromasına göre nargileler. Masada kendi yerleri vardır, ikramların yerini almazlar. */
export const hookahIds = ['nargile-elma', 'nargile-nane', 'nargile-uzum', 'nargile-karpuz', 'nargile-seftali', 'nargile-gul', 'nargile-kahve'] as const
/** İkram o maçın masasına konur, maçla birlikte kalkar. */
export const treatIds = [
  'cay', 'simit', 'kahve', 'cerez', 'lokum', 'limonata', 'karpuz', 'dondurma', 'baklava', 'semaver',
  'ayran', 'gazoz', 'kestane', 'salep', 'midye', 'meyve', 'pasta', 'kunefe', ...hookahIds,
] as const
export type HookahId = (typeof hookahIds)[number]
export type TreatId = (typeof treatIds)[number]
export const treatPrices: Readonly<Record<TreatId, number>> = {
  cay: 10, simit: 10, kahve: 15, cerez: 15, lokum: 20, limonata: 20, karpuz: 20, dondurma: 25, baklava: 30, semaver: 50,
  ayran: 10, gazoz: 15, kestane: 15, salep: 20, midye: 25, meyve: 25, pasta: 30, kunefe: 35,
  'nargile-elma': 60, 'nargile-nane': 60, 'nargile-uzum': 65, 'nargile-karpuz': 65, 'nargile-seftali': 70, 'nargile-gul': 70, 'nargile-kahve': 75,
}
/** Menünün bölümleri. Her ikram tek bölümdedir. */
export const treatGroups = {
  nargile: hookahIds,
  sicak: ['cay', 'kahve', 'salep', 'semaver'],
  soguk: ['ayran', 'gazoz', 'limonata'],
  atistirmalik: ['simit', 'cerez', 'kestane', 'karpuz', 'midye', 'meyve'],
  tatli: ['lokum', 'dondurma', 'baklava', 'pasta', 'kunefe'],
} as const satisfies Readonly<Record<string, readonly TreatId[]>>
export type TreatGroup = keyof typeof treatGroups

/** Oyuncunun önündeki ikram yeri sayısı. Yerler dolunca yeni ikram en eskisinin yerine gelir. */
export const TREATS_PER_PLAYER = 3
/** Nargilenin yeri ikramlardan sonraki sıradır, her oyuncunun önünde bir tanedir. */
export const HOOKAH_SLOT = TREATS_PER_PLAYER

const has = <T extends string>(ids: readonly T[], value: unknown): value is T => ids.some(id => id === value)
export const isFrameId = (value: unknown): value is FrameId => has(frameIds, value)
export const isEffectId = (value: unknown): value is EffectId => has(effectIds, value)
export const isItemId = (value: unknown): value is ItemId => has(itemIds, value)
export const isTreatId = (value: unknown): value is TreatId => has(treatIds, value)
export const isHookah = (value: unknown): value is HookahId => has(hookahIds, value)
export const isWearKind = (value: unknown): value is WearKind => has(wearKinds, value)
/** Ürünün takıldığı yer. Avatarda null. */
export const wearKindOf = (item: ItemId): WearKind | null => wearKinds.find(kind => has<string>(wearables[kind], item)) ?? null

/** Oyuncunun her yerde görünen hali. Rakip de aynısını görür. */
export type Look = { readonly avatar: AvatarId; readonly frame: FrameId | null; readonly effect: EffectId | null }
/** Oyuncunun masaya getirdiği pullar, zarlar ve tahta. Null, tavlanın kendi takımıdır. */
export type Sets = { readonly checkers: CheckerSetId | null; readonly dice: DiceSetId | null; readonly board: BoardSetId | null }
export const plainSets: Sets = { checkers: null, dice: null, board: null }
/**
 * Bir koltuktan bakanın gördüğü tahta. Kendi özel tahtası varsa odur, yoksa rakibinki görünür.
 * Böylece tek özel tahtayı iki oyuncu da görür, iki özel tahta varsa herkes kendisininkinde oynar.
 */
export const boardSeenBy = (viewer: Color, sets: Readonly<Record<Color, Pick<Sets, 'board'>>>): BoardSetId | null =>
  sets[viewer].board ?? sets[viewer === 'A' ? 'B' : 'A'].board
/** Harcanabilir altın ve sıralamayı belirleyen puan. */
export type Balance = { readonly points: number; readonly gold: number }
/** Oyuncunun yalnız kendisinin gördüğü birikimi. */
export type Wallet = Balance & { readonly doubles: number; readonly doors: number; readonly hits: number; readonly borneOff: number }
export const emptyWallet: Wallet = { points: 0, gold: 0, doubles: 0, doors: 0, hits: 0, borneOff: 0 }

/** Satın alma veya takma sonucu: oyuncunun yeni görünüşü ve kalan altını. */
export type Purchase = { readonly look: Look & Sets; readonly gold: number }

/** Sıralamanın bir satırı. Kullanıcı kimliği taşımaz. */
export type Rank = Look & { readonly rank: number; readonly name: string; readonly points: number; readonly own: boolean }

/** İlk sıralar. `own`, oyuncu listede değilse kendi yeridir. */
export type Ranking = { readonly top: readonly Rank[]; readonly own: Rank | null }
