/** Sunucunun saatiyle eşlenen geri sayım. Karar vermez, yalnız gösterir: süre aşımına sunucu bakar. */
export type TurnClock = {
  /**
   * Yanıttaki kalan süre. Yolda geçen zaman tahmini hep geç gösterir, bu yüzden aynı sürümün en erken bitişi tutulur.
   * `restart`: ekran arka plandan döndü, eski tahmin atılır.
   */
  readonly sync: (revision: number, remainingMs: number | null, restart?: boolean) => void
  /** Kalan saniye, yukarı yuvarlanır. Süre işlemiyorsa null. */
  readonly seconds: () => number | null
  /** Dinleyen varken her saniye başında haber verir. */
  readonly subscribe: (listener: () => void) => () => void
}

/** Tahminler bundan çok ayrılırsa cihazın saati değişmiştir, yenisi geçerlidir. */
const DRIFT_MS = 5_000

export function createTurnClock(now: () => number = Date.now): TurnClock {
  const listeners = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let until: number | null = null
  let known: number | null = null

  const seconds = () => (until === null ? null : Math.max(0, Math.ceil((until - now()) / 1000)))
  function tick() {
    clearTimeout(timer)
    const left = until === null ? 0 : until - now()
    if (listeners.size === 0 || left <= 0) return
    // Gösterge tam değiştiği anda uyanır.
    timer = setTimeout(() => {
      listeners.forEach(notify => notify())
      tick()
    }, (left % 1000) + 5)
  }

  return {
    seconds,
    sync(revision, remainingMs, restart = false) {
      const next = remainingMs === null ? null : now() + remainingMs
      const same = revision === known && until !== null && next !== null && !restart && Math.abs(next - until) < DRIFT_MS
      until = same ? Math.min(until!, next) : next
      known = revision
      listeners.forEach(notify => notify())
      tick()
    },
    subscribe(listener) {
      listeners.add(listener)
      tick()
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) clearTimeout(timer)
      }
    },
  }
}
