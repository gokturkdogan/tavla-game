/** Çizim maliyetini belirleyen basamaklar, en iyiden en hafife. `ratio` CSS pikseli başına çizilen piksel, `shadow` gölge haritasının kenarıdır. */
export const levels = [
  { ratio: 2, shadow: 2048 },
  { ratio: 1.5, shadow: 1024 },
  { ratio: 1.25, shadow: 1024 },
  { ratio: 1, shadow: 512 },
] as const

/** Karelerin dörtte biri bundan uzun sürüyorsa hareket akıcı değildir (40 kare/sn). */
const SLOW_MS = 25
/** Bu kadar yavaşsa iki basamak birden inilir ve geri dönülmez. */
const VERY_SLOW_MS = 50
/** Daha uzun ara kare süresi değil, bekleme veya arka plandır. */
const GAP_MS = 400
const MIN_FRAMES = 12
/** En alt basamak kareleri en az bu kadar kısaltmalıdır. */
const WORTH = 0.9

export type Quality = {
  readonly level: () => number
  /** Hareketin her karesinde çağrılır. */
  readonly frame: (now: number) => void
  /** Hareket bitince çağrılır. Basamak değiştiyse true döner. */
  readonly settle: () => boolean
}

/**
 * Gerçek kare sürelerine göre basamak seçer. Hareket sürerken değil, bitince değişir.
 * Ekran kareleri yenileme süresinin katlarına yuvarlar, tek basamak bu yüzden hiç fark ettirmeyebilir ve inmeye devam edilir.
 * En alt basamak da kareleri kısaltmadıysa darboğaz çizim değildir (düşük güç modunun 30 kare sınırı gibi), baştaki görüntüye dönülür ve orada kalınır.
 * Çok yavaş cihazda dönülmez, orada ölçüm gürültülüdür ve tam çözünürlük en kötü seçimdir.
 */
export function createQuality(): Quality {
  let level = 0
  let fixed = false
  let last: number | null = null
  let gaps: number[] = []
  /** İnmeye başlanan basamak ve oradaki kare süresi. */
  let start: { level: number; pace: number } | null = null

  return {
    level: () => level,
    frame(now) {
      const gap = last === null ? 0 : now - last
      last = now
      if (gap > 0 && gap < GAP_MS) gaps.push(gap)
    },
    settle() {
      last = null
      if (fixed || gaps.length < MIN_FRAMES) return false
      const pace = gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.75)]!
      gaps = []
      const old = level
      if (pace <= SLOW_MS) start = null
      else if (level < levels.length - 1) {
        start ??= { level, pace }
        level = Math.min(levels.length - 1, level + (pace > VERY_SLOW_MS ? 2 : 1))
      } else {
        if (start && start.pace <= VERY_SLOW_MS && pace > start.pace * WORTH) level = start.level
        fixed = true
      }
      return level !== old
    },
  }
}
