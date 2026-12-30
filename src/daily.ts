import { checkerSetIds, diceSetIds, effectIds, frameIds, itemIds, itemPrices, type ItemId } from './shop.ts'

/**
 * Günlük hediyenin kuralları. Gün sınırı herkes için aynıdır: Türkiye saatiyle gece yarısı.
 * Hediyeyi sunucu seçer, istemci yalnız sandığı açmak istediğini söyler.
 */
export const DAILY_ZONE = 'Europe/Istanbul'

/** Sürpriz ürünün çekildiği havuz: süs (çerçeve ve isim efekti), takım (pul ve zar), büyük (her şeyden). */
export type Pool = 'sus' | 'takim' | 'buyuk'
export type DailyGift = { readonly gold: number; readonly pool: Pool | null }
/** Serinin yedi günü. Yedinci günden sonra baştan döner, seri saymaya devam eder. */
export const dailyGifts: readonly DailyGift[] = [
  { gold: 20, pool: null }, { gold: 30, pool: null }, { gold: 10, pool: 'sus' }, { gold: 40, pool: null },
  { gold: 10, pool: 'takim' }, { gold: 80, pool: null }, { gold: 100, pool: 'buyuk' },
]
const within = (ids: readonly ItemId[], from: number, to: number) => ids.filter(id => itemPrices[id] >= from && itemPrices[id] <= to)
export const dailyPools: Readonly<Record<Pool, readonly ItemId[]>> = {
  sus: within([...frameIds, ...effectIds], 0, 200),
  takim: within([...checkerSetIds, ...diceSetIds], 0, 300),
  buyuk: within(itemIds, 300, 600),
}
/** Havuzdaki her ürün zaten oyuncununsa ürünün yerine gelen altın. */
export const poolGold: Readonly<Record<Pool, number>> = { sus: 60, takim: 100, buyuk: 200 }

/** Bir günün alınmış hediyesi. `day` YYYY-AA-GG biçimindedir. */
export type Claim = { readonly day: string; readonly streak: number; readonly gold: number; readonly item: ItemId | null }
/** Oyuncunun bugünkü durumu. `streak` bugüne kadarki seridir, kaçırılan günde sıfırlanır. `gift` bugün açılan sandıktan çıkandır. */
export type Daily = { readonly day: string; readonly streak: number; readonly gift: Pick<Claim, 'gold' | 'item'> | null }
/** Sandığı açma sonucu: yeni durum ve cüzdandaki altın. */
export type Opened = { readonly daily: Daily; readonly gold: number }

const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: DAILY_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
export function dayOf(now: Date): string {
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}
export const dayBefore = (day: string): string => new Date(Date.parse(day + 'T00:00:00Z') - 86_400_000).toISOString().slice(0, 10)

export function dailyOf(last: Claim | null, day: string): Daily {
  if (last?.day === day) return { day, streak: last.streak, gift: { gold: last.gold, item: last.item } }
  return { day, streak: last?.day === dayBefore(day) ? last.streak : 0, gift: null }
}
/** Serinin verilen günü yedilik dizinin kaçıncısıdır, sıfırdan başlar. */
export const stepOf = (streak: number): number => (streak - 1) % dailyGifts.length
/** Sandığı bekleyen ya da bugün açılan gün. */
export const streakToday = ({ streak, gift }: Daily): number => (gift ? streak : streak + 1)
