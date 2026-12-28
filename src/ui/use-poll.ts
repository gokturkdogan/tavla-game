import { useEffect, useEffectEvent } from 'react'

/**
 * Açılışta, ekran yeniden görününce ve `delay` verildiyse o aralıkla çalışır. Aynı anda tek iş yürür, gizli sekmede durur.
 * Geri tuşuyla dönülen eski sayfa da böylece hemen güncellenir.
 */
export function usePoll(work: () => Promise<void>, delay: number | null): void {
  const run = useEffectEvent(work)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let busy = false
    let stopped = false
    const tick = async () => {
      if (busy || stopped || document.hidden) return
      clearTimeout(timer)
      busy = true
      await run()
      busy = false
      if (!stopped && delay !== null) timer = setTimeout(tick, delay)
    }
    void tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [delay])
}
